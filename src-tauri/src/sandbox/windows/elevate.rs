//! Einmalige Einrichtung mit Administratorrechten (eine Windows-Abfrage):
//! - Ordner auf dem Weg zu den Spieldateien, die nur ein Administrator ändern darf (`C:\`, `C:\Users`), für den
//!   Container auflistbar machen. Ohne das scheitert Java in der Sandbox an `toRealPath` (Fabric) und meldet über
//!   `Files.isWritable` jede Datei als schreibgeschützt (es fragt dafür das Laufwerk ab).
//! - Lokale Verbindungen (Loopback) für den Container erlauben (Token-Schutz, Server auf diesem PC).
//!
//! Der Launcher startet sich dafür selbst erhöht mit [`ARG`]; [`run_from_args`] erledigt das und beendet sich.
use super::acl::wide;
use super::{loopback, setup};
use std::io;
use std::path::{Path, PathBuf};
use windows_sys::Win32::Foundation::{CloseHandle, WAIT_OBJECT_0};
use windows_sys::Win32::System::Threading::{WaitForSingleObject, CREATE_NO_WINDOW};
use windows_sys::Win32::UI::Shell::{ShellExecuteExW, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW};

pub const ARG: &str = "--vibe-sandbox-setup";

/// Ist der Container fertig eingerichtet (Loopback und `paths` auflistbar)?
pub fn ready(sid: &str, paths: &[PathBuf]) -> bool {
    loopback::is_exempt(sid) && paths.iter().all(|p| !p.is_dir() || setup::listable(p, sid))
}

/// `data_root` und alle Ordner darüber: Was der Launcher selbst freigeben kann, gibt er frei; zurück kommt,
/// wofür Administratorrechte nötig sind.
pub fn pending_for(data_root: &Path, sid: &str) -> Vec<PathBuf> {
    data_root.ancestors().filter(|p| p.is_dir() && setup::allow_list(p, sid).is_err()).map(Path::to_path_buf).collect()
}

/// Im erhöht gestarteten Launcher: `--vibe-sandbox-setup <Container-SID> <Ordner>...`.
/// `Some(Exit-Code)`, wenn der Prozess dafür gestartet wurde.
pub fn run_from_args() -> Option<i32> {
    let mut args = std::env::args_os().skip(1);
    if args.next()? != ARG {
        return None;
    }
    let sid = args.next().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
    // Nur AppContainer-SIDs: Der Helfer gibt nie anderen Konten etwas frei
    if !sid.starts_with("S-1-15-2-") {
        return Some(2);
    }
    let mut failed = 0;
    for p in args.map(PathBuf::from).filter(|p| p.is_dir()) {
        if setup::allow_list(&p, &sid).is_err() {
            failed += 1;
        }
    }
    if !loopback::is_exempt(&sid) {
        use std::os::windows::process::CommandExt;
        let _ = std::process::Command::new("CheckNetIsolation.exe")
            .args(["LoopbackExempt", "-a", &format!("-p={sid}")])
            .creation_flags(CREATE_NO_WINDOW)
            .status();
    }
    Some(if failed == 0 && loopback::is_exempt(&sid) { 0 } else { 1 })
}

/// Windows-Abfrage (UAC) zeigen und die Einrichtung erhöht ausführen. Blockiert, bis sie beantwortet ist.
/// `Ok(true)`, wenn danach alles eingerichtet ist; abgebrochen: `Err` mit Code 1223.
pub fn request(sid: &str, paths: &[PathBuf]) -> io::Result<bool> {
    if ready(sid, paths) {
        return Ok(true);
    }
    let exe = std::env::current_exe()?;
    let mut params = String::new();
    for a in [ARG.to_string(), sid.to_string()].into_iter().chain(paths.iter().map(|p| p.to_string_lossy().to_string())) {
        if !params.is_empty() {
            params.push(' ');
        }
        super::spawn::quote(&a, &mut params);
    }
    let (verb, file, params) = (wide("runas"), wide(&exe), wide(params));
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
    Ok(ready(sid, paths))
}
