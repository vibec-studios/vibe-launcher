//! Windows-Backend: ein AppContainer für alle Instanzen (eine Loopback-Freigabe reicht), dazu je Instanz eine
//! eigene Capability-SID, die nur den Ordner dieser Instanz beschreiben darf.
pub mod acl;
pub mod elevate;
pub mod loopback;
pub mod setup;
pub mod spawn;
pub mod winsta;
#[cfg(test)]
mod e2e;

use sha2::Digest;

pub const CONTAINER: &str = "VibeLauncher.GameSandbox";

/// Kennungen eines sandboxierten Starts.
#[derive(Debug, Clone)]
pub struct Container {
    pub sid: String,
    pub instance_cap: String,
    /// Gemeinsame Capability für das Maus-Recht an der Window Station ([`winsta`]).
    pub cursor_cap: String,
}

impl Container {
    /// Capabilities des Spielprozesses.
    pub fn caps(&self) -> Vec<String> {
        vec![self.instance_cap.clone(), self.cursor_cap.clone()]
    }
}

pub fn container_sid() -> std::io::Result<String> {
    static SID: std::sync::OnceLock<String> = std::sync::OnceLock::new();
    if let Some(s) = SID.get() {
        return Ok(s.clone());
    }
    let s = acl::container_sid(CONTAINER)?;
    Ok(SID.get_or_init(|| s).clone())
}

pub fn instance_cap(instance_id: &str) -> std::io::Result<String> {
    let hash = hex::encode(sha2::Sha256::digest(instance_id.as_bytes()));
    acl::capability_sid(&format!("vibeLauncherInstance{}", &hash[..24]))
}

/// Capability-SID für das Maus-Recht. Bewusst keine Paket-SID (`S-1-15-2-…`) an der Window Station: Damit
/// stürzt der GPU-Prozess von Chromium-Browsern ab (siehe [`winsta`]).
pub fn cursor_cap() -> std::io::Result<String> {
    acl::capability_sid("vibeLauncherCursor")
}

/// Beim Launcher-Start: das Window-Station-ACE der Container-SID aus dev-Builds vom 17.12.2026 entfernen (es
/// bricht Chrome, Edge und Brave bis zur nächsten Abmeldung). Legt kein AppContainer-Profil an.
pub fn forget_legacy_acl() {
    let Ok(sid) = acl::derive_container_sid(CONTAINER) else { return };
    match winsta::forget_legacy(&sid) {
        Ok(true) => tracing::info!("Sandbox: altes Window-Station-Recht des Containers entfernt"),
        Ok(false) => {}
        Err(e) => tracing::warn!("Sandbox: altes Window-Station-Recht nicht entfernbar: {e}"),
    }
}

pub fn container(instance_id: &str) -> std::io::Result<Container> {
    Ok(Container { sid: container_sid()?, instance_cap: instance_cap(instance_id)?, cursor_cap: cursor_cap()? })
}
