//! Win32: AppContainer-Profil, Capability-SIDs und Datei-Rechte.
use std::ffi::OsStr;
use std::io;
use std::os::windows::ffi::OsStrExt;
use std::path::Path;
use std::ptr::null_mut;
use windows_sys::Win32::Foundation::{LocalFree, ERROR_SUCCESS, HLOCAL};
use windows_sys::Win32::Security::Authorization::*;
use windows_sys::Win32::Security::Isolation::{CreateAppContainerProfile, DeriveAppContainerSidFromAppContainerName};
use windows_sys::Win32::Security::*;

pub(super) fn wide(s: impl AsRef<OsStr>) -> Vec<u16> {
    s.as_ref().encode_wide().chain(Some(0)).collect()
}

unsafe fn from_wide(p: *const u16) -> String {
    if p.is_null() {
        return String::new();
    }
    let mut n = 0;
    while *p.add(n) != 0 {
        n += 1;
    }
    String::from_utf16_lossy(std::slice::from_raw_parts(p, n))
}

fn win_err(code: u32) -> io::Error {
    io::Error::from_raw_os_error(code as i32)
}

unsafe fn sid_string(sid: PSID) -> io::Result<String> {
    let mut p = null_mut();
    if ConvertSidToStringSidW(sid, &mut p) == 0 {
        return Err(io::Error::last_os_error());
    }
    let s = from_wide(p);
    LocalFree(p as HLOCAL);
    Ok(s)
}

/// SID aus Text, freigegeben beim Drop.
pub(super) struct OwnedSid(pub PSID);

impl OwnedSid {
    pub fn parse(s: &str) -> io::Result<OwnedSid> {
        let w = wide(s);
        let mut sid = null_mut();
        if unsafe { ConvertStringSidToSidW(w.as_ptr(), &mut sid) } == 0 {
            return Err(io::Error::last_os_error());
        }
        Ok(OwnedSid(sid))
    }
}

impl Drop for OwnedSid {
    fn drop(&mut self) {
        unsafe { LocalFree(self.0 as HLOCAL) };
    }
}

/// AppContainer-Profil anlegen (oder vorhandenes nutzen) und seine SID liefern.
pub fn container_sid(name: &str) -> io::Result<String> {
    const ALREADY_EXISTS: i32 = 0x800700B7u32 as i32;
    let n = wide(name);
    let mut sid: PSID = null_mut();
    unsafe {
        let mut hr = CreateAppContainerProfile(n.as_ptr(), n.as_ptr(), wide("Vibe Launcher – Spiel-Sandbox").as_ptr(), null_mut(), 0, &mut sid);
        if hr == ALREADY_EXISTS {
            hr = DeriveAppContainerSidFromAppContainerName(n.as_ptr(), &mut sid);
        }
        if hr != 0 {
            return Err(io::Error::other(format!("AppContainer-Profil nicht verfügbar (HRESULT {hr:#x})")));
        }
        let s = sid_string(sid);
        FreeSid(sid);
        s
    }
}

/// SID eines AppContainers nur ableiten, ohne das Profil anzulegen.
pub fn derive_container_sid(name: &str) -> io::Result<String> {
    let n = wide(name);
    let mut sid: PSID = null_mut();
    unsafe {
        let hr = DeriveAppContainerSidFromAppContainerName(n.as_ptr(), &mut sid);
        if hr != 0 {
            return Err(io::Error::other(format!("AppContainer-SID nicht ableitbar (HRESULT {hr:#x})")));
        }
        let s = sid_string(sid);
        FreeSid(sid);
        s
    }
}

/// SID einer eigenen Capability (z. B. je Instanz), abgeleitet aus dem Namen.
pub fn capability_sid(name: &str) -> io::Result<String> {
    let n = wide(name);
    let (mut groups, mut ngroups, mut caps, mut ncaps) = (null_mut::<PSID>(), 0u32, null_mut::<PSID>(), 0u32);
    unsafe {
        if DeriveCapabilitySidsFromName(n.as_ptr(), &mut groups, &mut ngroups, &mut caps, &mut ncaps) == 0 {
            return Err(io::Error::last_os_error());
        }
        let out = if ncaps > 0 { sid_string(*caps) } else { Err(io::Error::other("keine Capability-SID")) };
        for i in 0..ngroups as usize {
            LocalFree(*groups.add(i) as HLOCAL);
        }
        for i in 0..ncaps as usize {
            LocalFree(*caps.add(i) as HLOCAL);
        }
        LocalFree(groups as HLOCAL);
        LocalFree(caps as HLOCAL);
        out
    }
}

/// DACL einer Datei/eines Ordners als SDDL.
pub fn read_sddl(path: &Path) -> io::Result<String> {
    let p = wide(path);
    let mut sd: PSECURITY_DESCRIPTOR = null_mut();
    unsafe {
        let r = GetNamedSecurityInfoW(p.as_ptr(), SE_FILE_OBJECT, DACL_SECURITY_INFORMATION, null_mut(), null_mut(), null_mut(), null_mut(), &mut sd);
        if r != ERROR_SUCCESS {
            return Err(win_err(r));
        }
        let mut out = null_mut();
        let ok = ConvertSecurityDescriptorToStringSecurityDescriptorW(sd, SDDL_REVISION_1, DACL_SECURITY_INFORMATION, &mut out, null_mut());
        LocalFree(sd as HLOCAL);
        if ok == 0 {
            return Err(io::Error::last_os_error());
        }
        let s = from_wide(out);
        LocalFree(out as HLOCAL);
        Ok(s)
    }
}

/// Geschützte (nicht erbende) DACL aus SDDL setzen.
pub fn write_protected_sddl(path: &Path, sddl: &str) -> io::Result<()> {
    let p = wide(path);
    let s = wide(sddl);
    let mut sd: PSECURITY_DESCRIPTOR = null_mut();
    unsafe {
        if ConvertStringSecurityDescriptorToSecurityDescriptorW(s.as_ptr(), SDDL_REVISION_1, &mut sd, null_mut()) == 0 {
            return Err(io::Error::last_os_error());
        }
        let (mut present, mut dacl, mut defaulted) = (0, null_mut::<ACL>(), 0);
        let r = if GetSecurityDescriptorDacl(sd, &mut present, &mut dacl, &mut defaulted) == 0 {
            Err(io::Error::last_os_error())
        } else {
            let info = DACL_SECURITY_INFORMATION | PROTECTED_DACL_SECURITY_INFORMATION;
            match SetNamedSecurityInfoW(p.as_ptr(), SE_FILE_OBJECT, info, null_mut(), null_mut(), dacl, null_mut()) {
                ERROR_SUCCESS => Ok(()),
                e => Err(win_err(e)),
            }
        };
        LocalFree(sd as HLOCAL);
        r
    }
}

/// DACL aus SDDL nur an diesem Ordner setzen, ohne sie an vorhandene Unterordner weiterzureichen (anders als
/// `SetNamedSecurityInfoW`, das z. B. bei `C:\` oder dem Benutzerprofil den ganzen Baum durchlaufen würde).
pub fn write_sddl_here(path: &Path, sddl: &str) -> io::Result<()> {
    let p = wide(path);
    let s = wide(sddl);
    let mut sd: PSECURITY_DESCRIPTOR = null_mut();
    unsafe {
        if ConvertStringSecurityDescriptorToSecurityDescriptorW(s.as_ptr(), SDDL_REVISION_1, &mut sd, null_mut()) == 0 {
            return Err(io::Error::last_os_error());
        }
        // „AI“ (automatisch vererbt) übernimmt Windows nur mit SE_DACL_AUTO_INHERIT_REQ; dabei bleiben die geerbten
        // Einträge des Ordners, wie sie sind, und nichts wird an Unterordner weitergereicht
        let dacl_flags = sddl.split_once("D:").map(|(_, d)| &d[..d.find('(').unwrap_or(d.len())]).unwrap_or("");
        if dacl_flags.contains("AI") {
            let bits = SE_DACL_AUTO_INHERIT_REQ | SE_DACL_AUTO_INHERITED;
            SetSecurityDescriptorControl(sd, bits, bits);
        }
        let r = if SetFileSecurityW(p.as_ptr(), DACL_SECURITY_INFORMATION, sd) == 0 { Err(io::Error::last_os_error()) } else { Ok(()) };
        LocalFree(sd as HLOCAL);
        r
    }
}

/// `sid` Rechte geben (zusätzlich zu bestehenden). `inherit`: an Unterordner und Dateien vererben
/// (Windows überträgt das dabei auf alle vorhandenen Einträge – bei großen Ordnern einmalig langsam).
pub fn grant(path: &Path, sid: &str, mask: u32, inherit: bool) -> io::Result<()> {
    let p = wide(path);
    let owned = OwnedSid::parse(sid)?;
    unsafe {
        let mut old: *mut ACL = null_mut();
        let mut sd: PSECURITY_DESCRIPTOR = null_mut();
        let r = GetNamedSecurityInfoW(p.as_ptr(), SE_FILE_OBJECT, DACL_SECURITY_INFORMATION, null_mut(), null_mut(), &mut old, null_mut(), &mut sd);
        if r != ERROR_SUCCESS {
            return Err(win_err(r));
        }
        let ea = EXPLICIT_ACCESS_W {
            grfAccessPermissions: mask,
            grfAccessMode: GRANT_ACCESS,
            grfInheritance: if inherit { SUB_CONTAINERS_AND_OBJECTS_INHERIT } else { NO_INHERITANCE },
            Trustee: TRUSTEE_W {
                pMultipleTrustee: null_mut(),
                MultipleTrusteeOperation: NO_MULTIPLE_TRUSTEE,
                TrusteeForm: TRUSTEE_IS_SID,
                TrusteeType: TRUSTEE_IS_WELL_KNOWN_GROUP,
                ptstrName: owned.0 as _,
            },
        };
        let mut new: *mut ACL = null_mut();
        let r = SetEntriesInAclW(1, &ea, old, &mut new);
        let out = if r != ERROR_SUCCESS {
            Err(win_err(r))
        } else {
            match SetNamedSecurityInfoW(p.as_ptr(), SE_FILE_OBJECT, DACL_SECURITY_INFORMATION, null_mut(), null_mut(), new, null_mut()) {
                ERROR_SUCCESS => Ok(()),
                e => Err(win_err(e)),
            }
        };
        LocalFree(new as HLOCAL);
        LocalFree(sd as HLOCAL);
        out
    }
}
