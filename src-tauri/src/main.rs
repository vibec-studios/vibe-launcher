// Kein zusätzliches Konsolenfenster unter Windows im Release-Build.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // Einmalige Sandbox-Einrichtung: der Launcher startet sich dafür selbst mit Administratorrechten
    #[cfg(windows)]
    if let Some(code) = vibe_launcher_lib::sandbox::windows::elevate::run_from_args() {
        std::process::exit(code);
    }
    vibe_launcher_lib::run()
}
