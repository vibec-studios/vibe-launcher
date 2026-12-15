//! Spielprozess im AppContainer starten (CreateProcessW mit SECURITY_CAPABILITIES). Rusts `Command` kann
//! keine Prozess-Attribute setzen, deshalb hier von Hand – Ausgabe über Pipes wie bei `tokio::process`.
use super::acl::{wide, OwnedSid};
use crate::sandbox::Spawned;
use std::io;
use std::os::windows::io::FromRawHandle;
use std::path::Path;
use std::ptr::null_mut;
use windows_sys::Win32::Foundation::*;
use windows_sys::Win32::Security::{CreateWellKnownSid, SECURITY_ATTRIBUTES, SECURITY_CAPABILITIES, SID_AND_ATTRIBUTES, WELL_KNOWN_SID_TYPE};
use windows_sys::Win32::Security::{WinCapabilityInternetClientServerSid, WinCapabilityInternetClientSid, WinCapabilityPrivateNetworkClientServerSid};
use windows_sys::Win32::Storage::FileSystem::{CreateFileW, FILE_SHARE_READ, FILE_SHARE_WRITE, OPEN_EXISTING};
use windows_sys::Win32::System::Pipes::CreatePipe;
use windows_sys::Win32::System::Threading::*;

const SE_GROUP_ENABLED: u32 = 0x4;

struct Owned(HANDLE);

impl Owned {
    fn take(mut self) -> HANDLE {
        std::mem::replace(&mut self.0, null_mut())
    }
}

impl Drop for Owned {
    fn drop(&mut self) {
        if !self.0.is_null() && self.0 != INVALID_HANDLE_VALUE {
            unsafe { CloseHandle(self.0) };
        }
    }
}

/// Argument nach den Regeln von `CommandLineToArgvW`/MSVCRT quoten.
pub fn quote(arg: &str, out: &mut String) {
    if !arg.is_empty() && !arg.contains([' ', '\t', '\n', '\x0b', '"']) {
        out.push_str(arg);
        return;
    }
    out.push('"');
    let mut slashes = 0usize;
    for c in arg.chars() {
        match c {
            '\\' => slashes += 1,
            '"' => {
                out.extend(std::iter::repeat('\\').take(slashes * 2 + 1));
                out.push('"');
                slashes = 0;
            }
            _ => {
                out.extend(std::iter::repeat('\\').take(slashes));
                out.push(c);
                slashes = 0;
            }
        }
    }
    out.extend(std::iter::repeat('\\').take(slashes * 2));
    out.push('"');
}

/// Umgebungsblock: aktuelle Umgebung, überschrieben von `extra` (Groß-/Kleinschreibung egal, sortiert).
pub fn env_block(extra: &[(String, String)]) -> Vec<u16> {
    let mut map: std::collections::BTreeMap<String, (String, String)> = std::collections::BTreeMap::new();
    for (k, v) in std::env::vars_os() {
        let (k, v) = (k.to_string_lossy().to_string(), v.to_string_lossy().to_string());
        if !k.is_empty() && !k.starts_with('=') {
            map.insert(k.to_uppercase(), (k, v));
        }
    }
    for (k, v) in extra {
        map.insert(k.to_uppercase(), (k.clone(), v.clone()));
    }
    let mut out: Vec<u16> = Vec::new();
    for (k, v) in map.values() {
        out.extend(format!("{k}={v}").encode_utf16());
        out.push(0);
    }
    out.push(0);
    out
}

fn well_known(kind: WELL_KNOWN_SID_TYPE) -> io::Result<Vec<u8>> {
    let mut buf = vec![0u8; 68];
    let mut len = buf.len() as u32;
    if unsafe { CreateWellKnownSid(kind, null_mut(), buf.as_mut_ptr() as _, &mut len) } == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(buf)
}

fn pipe(sa: &SECURITY_ATTRIBUTES) -> io::Result<(Owned, Owned)> {
    let (mut r, mut w) = (null_mut(), null_mut());
    if unsafe { CreatePipe(&mut r, &mut w, sa, 64 * 1024) } == 0 {
        return Err(io::Error::last_os_error());
    }
    let (r, w) = (Owned(r), Owned(w));
    // Nur das Schreibende erbt das Kind
    if unsafe { SetHandleInformation(r.0, HANDLE_FLAG_INHERIT, 0) } == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok((r, w))
}

pub struct Request<'a> {
    pub program: &'a Path,
    pub args: &'a [String],
    pub cwd: &'a Path,
    pub env: Vec<(String, String)>,
    pub container_sid: &'a str,
    pub capabilities: &'a [String],
}

pub fn spawn(req: Request) -> io::Result<Spawned> {
    let container = OwnedSid::parse(req.container_sid)?;
    let custom: Vec<OwnedSid> = req.capabilities.iter().map(|c| OwnedSid::parse(c)).collect::<io::Result<_>>()?;
    let mut net = Vec::new();
    for k in [WinCapabilityInternetClientSid, WinCapabilityInternetClientServerSid, WinCapabilityPrivateNetworkClientServerSid] {
        net.push(well_known(k)?);
    }
    let mut caps: Vec<SID_AND_ATTRIBUTES> = net.iter_mut().map(|b| SID_AND_ATTRIBUTES { Sid: b.as_mut_ptr() as _, Attributes: SE_GROUP_ENABLED }).collect();
    caps.extend(custom.iter().map(|c| SID_AND_ATTRIBUTES { Sid: c.0, Attributes: SE_GROUP_ENABLED }));
    let mut sc = SECURITY_CAPABILITIES { AppContainerSid: container.0, Capabilities: caps.as_mut_ptr(), CapabilityCount: caps.len() as u32, Reserved: 0 };

    let sa = SECURITY_ATTRIBUTES { nLength: std::mem::size_of::<SECURITY_ATTRIBUTES>() as u32, lpSecurityDescriptor: null_mut(), bInheritHandle: 1 };
    let (out_r, out_w) = pipe(&sa)?;
    let (err_r, err_w) = pipe(&sa)?;
    let nul = wide("NUL");
    let stdin = Owned(unsafe { CreateFileW(nul.as_ptr(), GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_WRITE, &sa, OPEN_EXISTING, 0, null_mut()) });
    if stdin.0 == INVALID_HANDLE_VALUE {
        return Err(io::Error::last_os_error());
    }

    let mut size = 0usize;
    unsafe { InitializeProcThreadAttributeList(null_mut(), 2, 0, &mut size) };
    let mut attr_buf = vec![0u64; size.div_ceil(8)];
    let attrs = attr_buf.as_mut_ptr() as LPPROC_THREAD_ATTRIBUTE_LIST;
    let mut inherit = [stdin.0, out_w.0, err_w.0];
    unsafe {
        if InitializeProcThreadAttributeList(attrs, 2, 0, &mut size) == 0 {
            return Err(io::Error::last_os_error());
        }
    }
    let result = (|| unsafe {
        if UpdateProcThreadAttribute(attrs, 0, PROC_THREAD_ATTRIBUTE_SECURITY_CAPABILITIES as usize, &mut sc as *mut _ as _, std::mem::size_of::<SECURITY_CAPABILITIES>(), null_mut(), null_mut()) == 0
            || UpdateProcThreadAttribute(attrs, 0, PROC_THREAD_ATTRIBUTE_HANDLE_LIST as usize, inherit.as_mut_ptr() as _, std::mem::size_of_val(&inherit), null_mut(), null_mut()) == 0
        {
            return Err(io::Error::last_os_error());
        }
        let mut si: STARTUPINFOEXW = std::mem::zeroed();
        si.StartupInfo.cb = std::mem::size_of::<STARTUPINFOEXW>() as u32;
        si.StartupInfo.dwFlags = STARTF_USESTDHANDLES;
        si.StartupInfo.hStdInput = stdin.0;
        si.StartupInfo.hStdOutput = out_w.0;
        si.StartupInfo.hStdError = err_w.0;
        si.lpAttributeList = attrs;
        let mut line = String::new();
        quote(&req.program.to_string_lossy(), &mut line);
        for a in req.args {
            line.push(' ');
            quote(a, &mut line);
        }
        let mut line = wide(&line);
        let env = env_block(&req.env);
        let cwd = wide(req.cwd);
        let app = req.program.is_absolute().then(|| wide(req.program));
        let app_ptr = app.as_ref().map_or(std::ptr::null(), |a| a.as_ptr());
        let mut pi: PROCESS_INFORMATION = std::mem::zeroed();
        let flags = EXTENDED_STARTUPINFO_PRESENT | CREATE_NO_WINDOW | CREATE_UNICODE_ENVIRONMENT;
        if CreateProcessW(app_ptr, line.as_mut_ptr(), null_mut(), null_mut(), 1, flags, env.as_ptr() as _, cwd.as_ptr(), &si.StartupInfo, &mut pi) == 0 {
            return Err(io::Error::last_os_error());
        }
        Ok(pi)
    })();
    unsafe { DeleteProcThreadAttributeList(attrs) };
    let pi = result?;
    drop((out_w, err_w, stdin));
    unsafe { CloseHandle(pi.hThread) };

    let reader = |h: Owned| -> Box<dyn tokio::io::AsyncRead + Unpin + Send> {
        Box::new(tokio::fs::File::from_std(unsafe { std::fs::File::from_raw_handle(h.take() as _) }))
    };
    let process = pi.hProcess as usize;
    let wait = Box::pin(async move {
        tokio::task::spawn_blocking(move || unsafe {
            let h = process as HANDLE;
            WaitForSingleObject(h, INFINITE);
            let mut code = 0u32;
            let ok = GetExitCodeProcess(h, &mut code) != 0;
            CloseHandle(h);
            ok.then_some(code as i32)
        })
        .await
        .map_err(io::Error::other)
    });
    Ok(Spawned { pid: Some(pi.dwProcessId), stdout: Some(reader(out_r)), stderr: Some(reader(err_r)), wait })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn q(a: &str) -> String {
        let mut s = String::new();
        quote(a, &mut s);
        s
    }

    #[test]
    fn quoting_follows_msvcrt() {
        assert_eq!(q("plain"), "plain");
        assert_eq!(q(""), "\"\"");
        assert_eq!(q("a b"), "\"a b\"");
        assert_eq!(q("C:\\a b\\"), "\"C:\\a b\\\\\"");
        assert_eq!(q("x\"y"), "\"x\\\"y\"");
        assert_eq!(q("-Dk=C:\\p\\"), "-Dk=C:\\p\\");
    }

    #[test]
    fn env_overrides_case_insensitively() {
        let block = env_block(&[("temp".into(), "X".into())]);
        let text = String::from_utf16_lossy(&block);
        assert!(text.contains("temp=X\0"));
        assert!(!text.to_uppercase().contains("TEMP=C:"));
    }
}
