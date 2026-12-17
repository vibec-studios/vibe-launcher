//! Mod-Sandbox: Der Spielprozess läuft (Windows) in einem AppContainer und darf nur auf den eigenen
//! Instanzordner, die Spieldateien, Java und vom Nutzer freigegebene Ordner zugreifen. Dazu Token-Schutz
//! (siehe [`authproxy`]). Beides ist standardmäßig an und je Instanz abschaltbar (`java.sandbox`).
pub mod authproxy;
pub mod commands;
pub mod grants;
pub mod sddl;
mod settings;
#[cfg(windows)]
pub mod windows;

pub use settings::*;

use crate::auth::LaunchAccount;
use crate::instance::Instance;
use crate::minecraft::install::Prepared;
use crate::minecraft::launch::LaunchPlan;
use crate::minecraft::LogLevel;
use crate::state::AppState;
use crate::tasks::TaskHandle;
use std::future::Future;
use std::pin::Pin;

/// Gestarteter Prozess, unabhängig davon, wie er gestartet wurde.
pub struct Spawned {
    pub pid: Option<u32>,
    pub stdout: Option<Box<dyn tokio::io::AsyncRead + Unpin + Send>>,
    pub stderr: Option<Box<dyn tokio::io::AsyncRead + Unpin + Send>>,
    /// Exit-Code (oder `None`, wenn keiner ermittelbar war)
    pub wait: Pin<Box<dyn Future<Output = std::io::Result<Option<i32>>> + Send>>,
}

/// Ergebnis der Vorbereitung: womit gestartet wird.
#[derive(Default)]
pub struct Launch {
    #[cfg(windows)]
    pub container: Option<windows::Container>,
}

pub fn supported() -> bool {
    cfg!(windows)
}

/// Sandbox und Token-Schutz für diesen Start vorbereiten (verändert `plan`).
pub async fn prepare(state: &AppState, inst: &Instance, prep: &Prepared, plan: &mut LaunchPlan, run: &str, acc: &LaunchAccount, task: &TaskHandle) -> Launch {
    let cfg = state.settings().sandbox;
    let gm = state.game.clone();
    let line = |level: LogLevel, text: &str| gm.launcher_line(run, level, text.to_string());
    let wanted = inst.java.sandbox.unwrap_or(cfg.enabled);
    #[allow(unused_mut)]
    let mut launch = Launch::default();

    #[cfg(windows)]
    let container = match wanted.then(|| windows::container(&inst.id)) {
        Some(Ok(c)) => Some(c),
        Some(Err(e)) => {
            line(LogLevel::Warn, &format!("Sandbox: nicht verfügbar ({e}) – das Spiel startet ohne Sandbox."));
            None
        }
        None => None,
    };
    #[cfg(windows)]
    if let Some(c) = container {
        task.stage("Sandbox wird vorbereitet …", Some(0.96));
        if setup_container(state, inst, prep, plan, run, &c, &cfg).await {
            line(LogLevel::Launcher, "Sandbox: aktiv – Mods können nur auf diese Instanz, die Spieldateien und freigegebene Ordner zugreifen.");
            launch.container = Some(c);
        }
    }
    #[cfg(windows)]
    let (sandboxed, loopback) = match &launch.container {
        Some(c) => (true, windows::loopback::is_exempt(&c.sid)),
        None => (false, true),
    };
    #[cfg(not(windows))]
    let (sandboxed, loopback) = {
        if wanted {
            line(LogLevel::Launcher, "Sandbox: auf diesem System noch nicht verfügbar (bisher nur Windows).");
        }
        (false, true)
    };
    if !wanted {
        line(LogLevel::Warn, "Sandbox: aus – Mods haben vollen Zugriff auf deinen PC.");
    }
    if sandboxed && !loopback {
        line(LogLevel::Launcher, "Sandbox: Server auf diesem PC (localhost) sind erst nach der einmaligen Windows-Freigabe erreichbar (Einstellungen → Sicherheit).");
    }
    if cfg.token_protection {
        protect_token(state, prep, plan, acc, &line, sandboxed && !loopback).await;
    }
    #[cfg(not(windows))]
    let _ = (task, run);
    launch
}

async fn protect_token(state: &AppState, prep: &Prepared, plan: &mut LaunchPlan, acc: &LaunchAccount, line: &(dyn Fn(LogLevel, &str) + Sync), blocked_loopback: bool) {
    // Offline-Start oder Testprofil: kein echtes Token
    if acc.access_token.len() < 20 {
        return;
    }
    if blocked_loopback {
        line(LogLevel::Warn, "Token-Schutz: aus – in der Sandbox braucht er die einmalige Windows-Freigabe (Einstellungen → Sicherheit).");
        return;
    }
    let hosts = match authproxy::authlib::supports(&plan.args) {
        authproxy::authlib::Support::Hosts(h) => h,
        authproxy::authlib::Support::Missing => {
            line(LogLevel::Launcher, "Token-Schutz: keine Authlib gefunden – aus.");
            return;
        }
        authproxy::authlib::Support::No => {
            line(LogLevel::Launcher, "Token-Schutz: für diese Minecraft-Version nicht möglich (erst ab 1.16).");
            return;
        }
    };
    match authproxy::ensure(state).await {
        Ok(proxy) => {
            let fake = proxy.register(acc);
            authproxy::apply(plan, &prep.resolved.main_class, &acc.access_token, &fake, &proxy.base(), &hosts);
            line(LogLevel::Launcher, "Token-Schutz: aktiv – Mods sehen nur ein Schein-Token. Realms sowie Namens- und Skinänderungen im Spiel gehen damit nicht.");
        }
        Err(e) => line(LogLevel::Warn, &format!("Token-Schutz: Auth-Proxy nicht startbar ({e}) – Start ohne Token-Schutz.")),
    }
}

#[cfg(windows)]
async fn setup_container(state: &AppState, inst: &Instance, prep: &Prepared, plan: &mut LaunchPlan, run: &str, c: &windows::Container, cfg: &SandboxSettings) -> bool {
    let gm = state.game.clone();
    let iso = grants::Isolated::for_instance(&state.paths.instance_dir(&inst.id));
    if let Err(e) = iso.create() {
        gm.launcher_line(run, LogLevel::Warn, format!("Sandbox: abgeschotteter Ordner nicht anlegbar ({e}) – Start ohne Sandbox."));
        return false;
    }
    let mut extra = vec![prep.client_jar.clone()];
    extra.extend(prep.log_config.clone());
    let g = grants::compute(grants::Inputs {
        data_root: &state.paths.root,
        meta: &state.paths.meta(),
        java_root: &state.paths.java_root(),
        java: std::path::Path::new(&prep.java.path),
        game_dir: &plan.cwd,
        isolated: &iso,
        args: &plan.args,
        extra_files: extra,
        folders: &cfg.folders,
    });
    let ids = (c.sid.clone(), c.instance_cap.clone());
    let (gm2, run2) = (gm.clone(), run.to_string());
    let report = tokio::task::spawn_blocking(move || {
        let on_slow = |p: &std::path::Path| {
            gm2.launcher_line(&run2, LogLevel::Launcher, format!("Sandbox: Zugriff auf {} wird einmalig eingerichtet (kann bei vielen Dateien etwas dauern) …", p.display()))
        };
        windows::setup::ensure(&g, &windows::setup::Ids { container: &ids.0, instance: &ids.1 }, &on_slow)
    })
    .await;
    let report = match report {
        Ok(r) => r,
        Err(e) => {
            gm.launcher_line(run, LogLevel::Warn, format!("Sandbox: Einrichtung fehlgeschlagen ({e}) – Start ohne Sandbox."));
            return false;
        }
    };
    for w in report.warnings.iter().take(5) {
        gm.launcher_line(run, LogLevel::Warn, format!("Sandbox: {w}"));
    }
    if report.warnings.len() > 5 {
        gm.launcher_line(run, LogLevel::Warn, format!("Sandbox: … und {} weitere Rechte-Warnungen", report.warnings.len() - 5));
    }
    if report.locked > 0 {
        gm.launcher_line(run, LogLevel::Launcher, format!("Sandbox: {} geteilte Dateien (Mods/Packs im Speicher) schreibgeschützt.", report.locked));
    }
    if !windows_ready(state, run, c, report.unlistable).await {
        return false;
    }
    // Ohne das Recht kann Minecraft die Maus nicht im Fenster halten (sie wandert auf den nächsten Bildschirm).
    let _ = windows::winsta::forget_legacy(&c.sid);
    if let Err(e) = windows::winsta::allow_cursor(&c.cursor_cap) {
        gm.launcher_line(run, LogLevel::Warn, format!("Sandbox: Maus-Sperre im Fenster nicht freigegeben ({e}) – die Maus kann beim Umsehen aus dem Fenster wandern."));
    }
    plan.env.extend(iso.env());
    grants::apply_isolated_props(&mut plan.args, &mut plan.display, &prep.resolved.main_class, &iso);
    true
}

/// Ordner, die nur ein Administrator freigeben kann (`C:\`, `C:\Users`): Ohne sie scheitert Java in der Sandbox
/// (`toRealPath`, `Files.isWritable`). Beim ersten Mal fragt Windows nach; abgelehnt: dieser Start ohne Sandbox.
#[cfg(windows)]
async fn windows_ready(state: &AppState, run: &str, c: &windows::Container, mut pending: Vec<std::path::PathBuf>) -> bool {
    if pending.is_empty() {
        return true;
    }
    let gm = state.game.clone();
    let marker = state.paths.root.join("sandbox").join("setup-asked.txt");
    let asked = std::fs::read_to_string(&marker).unwrap_or_default();
    let new: Vec<String> = pending.iter().map(|p| p.display().to_string()).filter(|p| !asked.lines().any(|l| l == p)).collect();
    if !new.is_empty() {
        let _ = std::fs::create_dir_all(marker.parent().unwrap_or(&state.paths.root));
        let _ = std::fs::write(&marker, format!("{asked}{}\n", new.join("\n")));
        gm.launcher_line(run, LogLevel::Launcher, "Sandbox: Windows fragt einmalig nach Administratorrechten – damit Java in der Sandbox läuft (Laufwerk und Benutzerordner auflisten, ohne Dateien zu lesen) und lokale Verbindungen gehen.".into());
        let (sid, paths) = (c.sid.clone(), pending.clone());
        let _ = tokio::task::spawn_blocking(move || windows::elevate::request(&sid, &paths)).await;
        pending.retain(|p| !windows::setup::listable(p, &c.sid));
    }
    if pending.is_empty() {
        gm.launcher_line(run, LogLevel::Launcher, "Sandbox: Windows-Freigabe erteilt.".into());
        return true;
    }
    let list = pending.iter().map(|p| p.display().to_string()).collect::<Vec<_>>().join(", ");
    gm.launcher_line(
        run,
        LogLevel::Warn,
        format!("Sandbox: aus für diesen Start – die einmalige Windows-Freigabe fehlt ({list}). Nachholen unter Einstellungen → Sicherheit → „Einmalig freigeben“."),
    );
    false
}

/// Im AppContainer starten.
#[cfg(windows)]
pub fn spawn(c: &windows::Container, program: &std::path::Path, plan: &LaunchPlan) -> std::io::Result<Spawned> {
    let env: Vec<(String, String)> = plan.env.iter().map(|(k, v)| (k.clone(), v.clone())).collect();
    windows::spawn::spawn(windows::spawn::Request {
        program,
        args: &plan.args,
        cwd: &plan.cwd,
        env,
        container_sid: &c.sid,
        capabilities: &c.caps(),
    })
}
