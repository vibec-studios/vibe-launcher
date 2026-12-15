//! Lokale Verbindungen (127.0.0.1) aus dem AppContainer. Windows sperrt sie standardmäßig; die Ausnahme
//! (`CheckNetIsolation LoopbackExempt`) braucht einmalig Administratorrechte (siehe `elevate`) und gilt dauerhaft für den Container.
use super::acl::OwnedSid;
use std::ptr::null_mut;
use windows_sys::Win32::NetworkManagement::WindowsFirewall::NetworkIsolationGetAppContainerConfig;
use windows_sys::Win32::Security::{EqualSid, SID_AND_ATTRIBUTES};
use windows_sys::Win32::System::Memory::{GetProcessHeap, HeapFree};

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
