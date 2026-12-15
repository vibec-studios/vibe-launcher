use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

/// Sandbox für den Spielprozess (Windows: AppContainer) und Token-Schutz (Schein-Token + lokaler Auth-Proxy).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct SandboxSettings {
    pub enabled: bool,
    pub token_protection: bool,
    /// Zusätzliche Ordner, auf die Mods zugreifen dürfen
    pub folders: Vec<SandboxFolder>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SandboxFolder {
    pub path: String,
    #[serde(default)]
    pub write: bool,
}

impl Default for SandboxSettings {
    fn default() -> Self {
        SandboxSettings { enabled: true, token_protection: true, folders: Vec::new() }
    }
}

impl SandboxSettings {
    /// Gesperrte oder doppelte Ordner entfernen.
    pub fn sanitize(&mut self, data_root: &Path) {
        let mut seen = std::collections::HashSet::new();
        self.folders.retain(|f| {
            let key = f.path.trim().to_lowercase();
            !key.is_empty() && seen.insert(key) && folder_check(Path::new(f.path.trim()), f.write, data_root, false).is_none()
        });
    }
}

fn env_dir(name: &str) -> Option<PathBuf> {
    std::env::var_os(name).map(PathBuf::from).filter(|p| !p.as_os_str().is_empty())
}

fn norm(p: &Path) -> String {
    let s = p.to_string_lossy().replace('/', "\\").to_lowercase();
    s.trim_end_matches('\\').to_string()
}

/// Liegt `p` in `root` (oder ist es)?
fn within(p: &str, root: &str) -> bool {
    p == root || p.starts_with(&format!("{root}\\"))
}

/// Darf dieser Ordner freigegeben werden? `None` = ja, sonst ein Grund-Code fürs Frontend:
/// `system`, `profile`, `secrets`, `launcher`, `documents_write`, `missing`.
pub fn folder_check(path: &Path, write: bool, data_root: &Path, must_exist: bool) -> Option<&'static str> {
    if !path.is_absolute() || path.parent().is_none() {
        return Some("system");
    }
    if must_exist && !path.is_dir() {
        return Some("missing");
    }
    let p = norm(path);
    // Launcher-Daten (Accounts, andere Instanzen) nie freigeben, auch keine Ordner darüber
    let data = norm(data_root);
    if within(&p, &data) || within(&data, &p) {
        return Some("launcher");
    }
    let home = dirs::home_dir().map(|h| norm(&h));
    if home.as_deref().is_some_and(|h| within(h, &p)) {
        return Some("profile");
    }
    // Systemordner
    for var in ["SystemRoot", "ProgramData", "ProgramFiles", "ProgramFiles(x86)"] {
        if env_dir(var).is_some_and(|d| within(&p, &norm(&d))) {
            return Some("system");
        }
    }
    // Typische Ziele von Datendieben (Browser, Discord, Passwortmanager, Wallets) und Autostart
    if let Some(h) = home.as_deref() {
        for sub in ["appdata", ".ssh", ".gnupg", ".aws", ".config", ".local", "library"] {
            if within(&p, &format!("{h}\\{sub}")) {
                return Some("secrets");
            }
        }
        // Dokumente: nur lesen (dort liegt u. a. das PowerShell-Profil)
        if write && within(&p, &format!("{h}\\documents")) {
            return Some("documents_write");
        }
    }
    if write {
        if let Some(d) = dirs::document_dir().map(|d| norm(&d)) {
            if within(&p, &d) {
                return Some("documents_write");
            }
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn launcher_and_profile_blocked() {
        let root = Path::new("C:\\Data\\VibeLauncher");
        assert_eq!(folder_check(Path::new("C:\\Data\\VibeLauncher\\instances"), false, root, false), Some("launcher"));
        assert_eq!(folder_check(Path::new("C:\\Data"), false, root, false), Some("launcher"));
        assert_eq!(folder_check(Path::new("C:\\"), false, root, false), Some("system"));
        assert_eq!(folder_check(Path::new("relative"), false, root, false), Some("system"));
        assert_eq!(folder_check(Path::new("D:\\Schematics"), true, root, false), None);
        if let Some(h) = dirs::home_dir() {
            assert_eq!(folder_check(&h, false, root, false), Some("profile"));
            assert_eq!(folder_check(&h.join("AppData").join("Roaming").join("x"), false, root, false), Some("secrets"));
        }
    }

    #[test]
    fn sanitize_drops_blocked_and_duplicates() {
        let mut s = SandboxSettings {
            folders: vec![
                SandboxFolder { path: "D:\\A".into(), write: true },
                SandboxFolder { path: "d:\\a".into(), write: false },
                SandboxFolder { path: "C:\\Data\\VibeLauncher".into(), write: false },
                SandboxFolder { path: " ".into(), write: false },
            ],
            ..Default::default()
        };
        s.sanitize(Path::new("C:\\Data\\VibeLauncher"));
        assert_eq!(s.folders.len(), 1);
    }
}
