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

pub fn container(instance_id: &str) -> std::io::Result<Container> {
    Ok(Container { sid: container_sid()?, instance_cap: instance_cap(instance_id)? })
}
