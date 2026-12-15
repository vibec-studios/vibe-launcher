use crate::error::{AppError, AppResult};
use crate::state::AppState;
use serde::Serialize;
use tauri::State;

#[derive(Debug, Clone, Serialize)]
pub struct Status {
    /// Sandbox auf diesem System verfügbar
    pub supported: bool,
    /// Einmalige Windows-Freigabe erteilt: lokale Verbindungen und Auflisten der Ordner über den Spieldateien
    /// (`None`: nicht nötig/unbekannt). Feldname aus der ersten Version beibehalten.
    pub loopback: Option<bool>,
}

#[tauri::command]
pub async fn sandbox_status(state: State<'_, AppState>) -> AppResult<Status> {
    #[cfg(windows)]
    {
        let root = state.paths.root.clone();
        let r = tokio::task::spawn_blocking(move || {
            super::windows::container_sid().map(|sid| super::windows::elevate::ready(&sid, &root.ancestors().map(|p| p.to_path_buf()).collect::<Vec<_>>()))
        })
        .await;
        Ok(match r {
            Ok(Ok(lb)) => Status { supported: true, loopback: Some(lb) },
            _ => Status { supported: false, loopback: None },
        })
    }
    #[cfg(not(windows))]
    {
        let _ = state;
        Ok(Status { supported: false, loopback: None })
    }
}

/// Einmalige Windows-Rückfrage (Administrator): lokale Verbindungen und Ordner über den Spieldateien (z. B.
/// `C:\`) für die Sandbox. `true`, wenn danach erteilt.
#[tauri::command]
pub async fn sandbox_allow_loopback(state: State<'_, AppState>) -> AppResult<bool> {
    #[cfg(windows)]
    {
        let root = state.paths.root.clone();
        tokio::task::spawn_blocking(move || {
            let sid = super::windows::container_sid().map_err(|e| AppError::msg(format!("Sandbox nicht verfügbar: {e}")))?;
            let pending = super::windows::elevate::pending_for(&root, &sid);
            match super::windows::elevate::request(&sid, &pending) {
                Ok(v) => Ok(v),
                // Abgebrochen (ERROR_CANCELLED)
                Err(e) if e.raw_os_error() == Some(1223) => Ok(false),
                Err(e) => Err(AppError::msg(format!("Freigabe fehlgeschlagen: {e}"))),
            }
        })
        .await
        .map_err(|e| AppError::msg(e.to_string()))?
    }
    #[cfg(not(windows))]
    {
        let _ = state;
        Err(AppError::Invalid("Nur unter Windows nötig".into()))
    }
}

/// Darf der Ordner freigegeben werden? `None` = ja, sonst Grund-Code.
#[tauri::command]
pub fn sandbox_folder_check(state: State<'_, AppState>, path: String, write: bool) -> Option<&'static str> {
    super::folder_check(std::path::Path::new(path.trim()), write, &state.paths.root, true)
}
