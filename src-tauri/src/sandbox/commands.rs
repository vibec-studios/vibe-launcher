use crate::error::{AppError, AppResult};
use crate::state::AppState;
use serde::Serialize;
use tauri::State;

#[derive(Debug, Clone, Serialize)]
pub struct Status {
    /// Sandbox auf diesem System verfügbar
    pub supported: bool,
    /// Einmalige Freigabe „Lokale Verbindungen“ erteilt (`None`: nicht nötig/unbekannt)
    pub loopback: Option<bool>,
}

#[tauri::command]
pub async fn sandbox_status() -> AppResult<Status> {
    #[cfg(windows)]
    {
        let r = tokio::task::spawn_blocking(|| super::windows::container_sid().map(|sid| super::windows::loopback::is_exempt(&sid))).await;
        Ok(match r {
            Ok(Ok(lb)) => Status { supported: true, loopback: Some(lb) },
            _ => Status { supported: false, loopback: None },
        })
    }
    #[cfg(not(windows))]
    {
        Ok(Status { supported: false, loopback: None })
    }
}

/// Windows-Rückfrage (Administrator) für lokale Verbindungen aus der Sandbox. `true`, wenn danach erteilt.
#[tauri::command]
pub async fn sandbox_allow_loopback() -> AppResult<bool> {
    #[cfg(windows)]
    {
        tokio::task::spawn_blocking(|| {
            let sid = super::windows::container_sid().map_err(|e| AppError::msg(format!("Sandbox nicht verfügbar: {e}")))?;
            match super::windows::loopback::request(&sid) {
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
        Err(AppError::Invalid("Nur unter Windows nötig".into()))
    }
}

/// Darf der Ordner freigegeben werden? `None` = ja, sonst Grund-Code.
#[tauri::command]
pub fn sandbox_folder_check(state: State<'_, AppState>, path: String, write: bool) -> Option<&'static str> {
    super::folder_check(std::path::Path::new(path.trim()), write, &state.paths.root, true)
}
