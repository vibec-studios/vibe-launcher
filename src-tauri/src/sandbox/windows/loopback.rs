//! Lokale Verbindungen (127.0.0.1) aus dem AppContainer. Windows sperrt sie standardmäßig; die Ausnahme
//! (`CheckNetIsolation LoopbackExempt`) braucht einmalig Administratorrechte und gilt dauerhaft für den Container.
use super::acl::{wide, OwnedSid};
use std::io;
use std::ptr::null_mut;
use windows_sys::Win32::Foundation::{CloseHandle, WAIT_OBJECT_0};
use windows_sys::Win32::NetworkManagement::WindowsFirewall::NetworkIsolationGetAppContainerConfig;
use windows_sys::Win32::Security::{EqualSid, SID_AND_ATTRIBUTES};
use windows_sys::Win32::System::Memory::{GetProcessHeap, HeapFree};
use windows_sys::Win32::System::Threading::WaitForSingleObject;
use windows_sys::Win32::UI::Shell::{ShellExecuteExW, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW};

/// Hat der Container die Loopback-Ausnahme?
pub fn is_exempt(sid: &str) -> bool {
    let Ok(me) = OwnedSid::parse(sid) else { return false };
    let mut n = 0u32;
    let mut arr: *mut SID_AND_ATTRIBUTES = null_mut();
    unsafe {
        if NetworkIsolationGetAppContainerConfig(&mut n, &mut arr) != 0 || arr.is_null() {
            return false;
        }
        let mut found = false;
        let heap = GetProcessHeap();
        for i in 0..n as usize {
            let e = *arr.add(i);
            found |= EqualSid(e.Sid, me.0) != 0;
            HeapFree(heap, 0, e.Sid as _);
        }
        HeapFree(heap, 0, arr as _);
        found
    }
}

/// Ausnahme mit Windows-Rückfrage (UAC) eintragen. Blockiert, bis der Dialog beantwortet ist.
pub fn request(sid: &str) -> io::Result<bool> {
    if is_exempt(sid) {
        return Ok(true);
    }
    let verb = wide("runas");
    let file = wide("CheckNetIsolation.exe");
    let params = wide(format!("LoopbackExempt -a -p={sid}"));
    let mut info: SHELLEXECUTEINFOW = unsafe { std::mem::zeroed() };
    info.cbSize = std::mem::size_of::<SHELLEXECUTEINFOW>() as u32;
    info.fMask = SEE_MASK_NOCLOSEPROCESS;
    info.lpVerb = verb.as_ptr();
    info.lpFile = file.as_ptr();
    info.lpParameters = params.as_ptr();
    info.nShow = 0; // SW_HIDE
    unsafe {
        if ShellExecuteExW(&mut info) == 0 {
            return Err(io::Error::last_os_error());
        }
        if !info.hProcess.is_null() {
            let _ = WaitForSingleObject(info.hProcess, 120_000) == WAIT_OBJECT_0;
            CloseHandle(info.hProcess);
        }
    }
    Ok(is_exempt(sid))
}
