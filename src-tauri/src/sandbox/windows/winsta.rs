//! Maus im Spielfenster halten. GLFW sperrt die Maus mit `ClipCursor` ins Fenster und zentriert sie mit
//! `SetCursorPos`; beides verlangt `WINSTA_WRITEATTRIBUTES` an der Window Station, das AppContainer standardmäßig
//! nicht haben (gemessen: Fehler 5). Ohne das Recht wandert die Maus beim Umsehen auf den nächsten Bildschirm.
//!
//! Das Recht bekommt eine eigene Capability (`vibeLauncherCursor`), die nur unsere Spielprozesse tragen – **nie die
//! Container-SID** (`S-1-15-2-…`): Ein Paket-SID-ACE an der Window Station lässt den GPU-Prozess von Chrome, Edge
//! und Brave beim Start abstürzen (0x80000003, „GPU process isn't usable“; gemessen 17.12.2026, Commit a4d0ce7).
//! Mit Capability-ACE laufen die Browser (gemessen). [`forget_legacy`] entfernt das alte ACE wieder.
//!
//! Windows baut die Window Station bei jeder Anmeldung neu, daher wird das Recht vor jedem Start geprüft und bei
//! Bedarf ergänzt; der Benutzer darf das ohne Admin (die Logon-SID hat `WRITE_DAC`). Prozesse übernehmen die Rechte
//! beim Start, also vor dem Spielstart setzen.
use std::ptr::null_mut;

use windows_sys::Win32::Foundation::{LocalFree, ERROR_SUCCESS, HANDLE};
use windows_sys::Win32::Security::Authorization::{
    ACCESS_MODE, ConvertStringSidToSidW, GetSecurityInfo, SetEntriesInAclW, SetSecurityInfo, EXPLICIT_ACCESS_W, GRANT_ACCESS, REVOKE_ACCESS, NO_MULTIPLE_TRUSTEE, SE_WINDOW_OBJECT, TRUSTEE_IS_SID,
    TRUSTEE_IS_UNKNOWN, TRUSTEE_W,
};
use windows_sys::Win32::Security::{EqualSid, GetAce, ACCESS_ALLOWED_ACE, ACL, ACL_SIZE_INFORMATION, AclSizeInformation, GetAclInformation, DACL_SECURITY_INFORMATION, PSECURITY_DESCRIPTOR, PSID};
use windows_sys::Win32::System::StationsAndDesktops::{CloseWindowStation, GetProcessWindowStation, GetUserObjectInformationW, OpenWindowStationW, UOI_NAME};

/// `WINSTA_WRITEATTRIBUTES`: Maus begrenzen und setzen.
pub const WRITE_ATTRIBUTES: u32 = 0x10;
const READ_CONTROL: u32 = 0x0002_0000;
const WRITE_DAC: u32 = 0x0004_0000;
const ACCESS_ALLOWED_ACE_TYPE: u8 = 0;

fn err(what: &str, code: u32) -> std::io::Error {
    std::io::Error::other(format!("{what}: Fehler {code}"))
}

/// Offenes Window-Station-Handle mit Leserecht auf die Rechte und `WRITE_DAC`.
struct Station(windows_sys::Win32::System::StationsAndDesktops::HWINSTA);

impl Drop for Station {
    fn drop(&mut self) {
        unsafe { CloseWindowStation(self.0) };
    }
}

fn open_station() -> std::io::Result<Station> {
    unsafe {
        let own = GetProcessWindowStation();
        let mut name = [0u16; 256];
        let mut len = 0u32;
        if own.is_null() || GetUserObjectInformationW(own as HANDLE, UOI_NAME, name.as_mut_ptr() as _, std::mem::size_of_val(&name) as u32, &mut len) == 0 {
            return Err(std::io::Error::last_os_error());
        }
        let h = OpenWindowStationW(name.as_ptr(), 0, READ_CONTROL | WRITE_DAC);
        if h.is_null() {
            return Err(std::io::Error::last_os_error());
        }
        Ok(Station(h))
    }
}

struct Sid(PSID);

impl Drop for Sid {
    fn drop(&mut self) {
        unsafe { LocalFree(self.0 as _) };
    }
}

fn sid(text: &str) -> std::io::Result<Sid> {
    let w: Vec<u16> = text.encode_utf16().chain(Some(0)).collect();
    let mut p: PSID = null_mut();
    if unsafe { ConvertStringSidToSidW(w.as_ptr(), &mut p) } == 0 {
        return Err(std::io::Error::last_os_error());
    }
    Ok(Sid(p))
}

/// ACEs dieser SID: (gewährt ein Allow-ACE `mask` vollständig?, gibt es überhaupt ein ACE?)
unsafe fn aces_of(dacl: *const ACL, sid: PSID, mask: u32) -> (bool, bool) {
    if dacl.is_null() {
        return (true, false); // keine DACL: alles erlaubt
    }
    let mut info: ACL_SIZE_INFORMATION = std::mem::zeroed();
    if GetAclInformation(dacl, &mut info as *mut _ as _, std::mem::size_of::<ACL_SIZE_INFORMATION>() as u32, AclSizeInformation) == 0 {
        return (false, false);
    }
    let (mut allows, mut any) = (false, false);
    for i in 0..info.AceCount {
        let mut ace: *mut core::ffi::c_void = null_mut();
        if GetAce(dacl, i, &mut ace) == 0 {
            continue;
        }
        // Allow-, Deny- und Audit-ACEs haben denselben Aufbau bis zur SID
        let a = &*(ace as *const ACCESS_ALLOWED_ACE);
        if EqualSid(&a.SidStart as *const u32 as PSID, sid) != 0 {
            any = true;
            allows |= a.Header.AceType == ACCESS_ALLOWED_ACE_TYPE && a.Mask & mask == mask;
        }
    }
    (allows, any)
}

/// DACL der Window Station lesen, `decide` entscheidet über eine Änderung (`None`: nichts tun).
fn update(sid_text: &str, decide: impl FnOnce(bool, bool) -> Option<(ACCESS_MODE, u32)>) -> std::io::Result<bool> {
    let st = open_station()?;
    let s = sid(sid_text)?;
    unsafe {
        let mut dacl: *mut ACL = null_mut();
        let mut sd: PSECURITY_DESCRIPTOR = null_mut();
        let r = GetSecurityInfo(st.0 as HANDLE, SE_WINDOW_OBJECT, DACL_SECURITY_INFORMATION, null_mut(), null_mut(), &mut dacl, null_mut(), &mut sd);
        if r != ERROR_SUCCESS {
            return Err(err("Window-Station-Rechte lesen", r));
        }
        let (allows, any) = aces_of(dacl, s.0, WRITE_ATTRIBUTES);
        let Some((mode, mask)) = decide(allows, any) else {
            LocalFree(sd as _);
            return Ok(false);
        };
        let ea = EXPLICIT_ACCESS_W {
            grfAccessPermissions: mask,
            grfAccessMode: mode,
            grfInheritance: 0,
            Trustee: TRUSTEE_W {
                pMultipleTrustee: null_mut(),
                MultipleTrusteeOperation: NO_MULTIPLE_TRUSTEE,
                TrusteeForm: TRUSTEE_IS_SID,
                TrusteeType: TRUSTEE_IS_UNKNOWN,
                ptstrName: s.0 as _,
            },
        };
        let mut new: *mut ACL = null_mut();
        let r = SetEntriesInAclW(1, &ea, dacl, &mut new);
        LocalFree(sd as _);
        if r != ERROR_SUCCESS {
            return Err(err("Window-Station-Rechte ändern", r));
        }
        let r = SetSecurityInfo(st.0 as HANDLE, SE_WINDOW_OBJECT, DACL_SECURITY_INFORMATION, null_mut(), null_mut(), new, null_mut());
        LocalFree(new as _);
        if r != ERROR_SUCCESS {
            return Err(err("Window-Station-Rechte schreiben", r));
        }
        Ok(true)
    }
}

/// Maus-Recht für die Capability `cap` setzen, falls es fehlt. `Ok(true)`, wenn etwas geändert wurde.
pub fn allow_cursor(cap: &str) -> std::io::Result<bool> {
    if !cap.starts_with("S-1-15-3-") {
        return Err(std::io::Error::other("nur Capability-SIDs (S-1-15-3-…), keine Paket-SIDs"));
    }
    update(cap, |allows, _| (!allows).then_some((GRANT_ACCESS, WRITE_ATTRIBUTES)))
}

/// Altes ACE der Container-SID (dev-Builds vom 17.12.2026) entfernen. Es bricht Chromium-Browser bis zur
/// nächsten Abmeldung. `Ok(true)`, wenn eins da war.
pub fn forget_legacy(container_sid: &str) -> std::io::Result<bool> {
    if !container_sid.starts_with("S-1-15-2-") {
        return Err(std::io::Error::other("keine AppContainer-SID"));
    }
    update(container_sid, |_, any| any.then_some((REVOKE_ACCESS, 0)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_capabilities_get_the_cursor_right() {
        assert!(allow_cursor("S-1-5-32-544").is_err());
        assert!(allow_cursor("S-1-15-2-1").is_err(), "Paket-SIDs an der Window Station brechen Chromium");
        assert!(forget_legacy("S-1-5-32-544").is_err());
    }
}

/// Live gegen die Window Station dieser Sitzung: `cargo test --lib winsta::live -- --ignored --nocapture`
#[cfg(test)]
mod live {
    use super::*;

    #[test]
    #[ignore]
    fn forget_legacy_removes_container_ace() {
        let c = crate::sandbox::windows::acl::derive_container_sid(crate::sandbox::windows::CONTAINER).unwrap();
        // altes ACE wie in a4d0ce7 nachstellen
        assert!(update(&c, |_, _| Some((GRANT_ACCESS, WRITE_ATTRIBUTES))).unwrap());
        assert!(forget_legacy(&c).unwrap(), "altes ACE muss entfernt werden");
        assert!(!forget_legacy(&c).unwrap(), "zweiter Aufruf ändert nichts");
        let cap = crate::sandbox::windows::cursor_cap().unwrap();
        allow_cursor(&cap).unwrap();
        assert!(!allow_cursor(&cap).unwrap(), "Capability-ACE bleibt bestehen");
    }
}
