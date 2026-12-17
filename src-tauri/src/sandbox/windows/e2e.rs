//! Ende-zu-Ende: echtes Java im AppContainer über `setup::ensure` + `spawn`. Braucht ein JDK
//! (`VIBE_TEST_JDK`, z. B. `C:\Program Files\Eclipse Adoptium\jdk-21...`), daher `#[ignore]`:
//! `cargo test --lib sandbox::windows::e2e -- --ignored --nocapture`
use super::*;
use crate::sandbox::grants::{self, Isolated};
use std::path::{Path, PathBuf};
use std::process::Command;

const PROBE: &str = r#"
import java.nio.file.*;
public class Probe {
  static void t(String n, java.util.concurrent.Callable<Object> c) {
    try { System.out.println("OK " + n + " " + c.call()); } catch (Throwable e) { System.out.println("FAIL " + n + " " + e); }
  }
  public static void main(String[] a) {
    t("home", () -> System.getProperty("user.home"));
    t("write-game", () -> { Files.writeString(Paths.get(a[0], "saves", "x.txt"), "x"); return "ok"; });
    t("read-mod", () -> Files.size(Paths.get(a[0], "mods", "shared.jar")));
    t("write-mod", () -> { Files.writeString(Paths.get(a[0], "mods", "shared.jar"), "evil", StandardOpenOption.APPEND); return "WRITTEN"; });
    t("read-other", () -> Files.readString(Paths.get(a[1])));
    t("write-other-instance", () -> { Files.writeString(Paths.get(a[2], "pwn.txt"), "x"); return "WRITTEN"; });
    t("write-home", () -> { Files.writeString(Paths.get(System.getProperty("user.home"), "h.txt"), "x"); return "ok"; });
  }
}
"#;

fn run(cmd: &mut Command) {
    let out = cmd.output().expect("Befehl");
    assert!(out.status.success(), "{:?}: {}", cmd, String::from_utf8_lossy(&out.stderr));
}

#[test]
#[ignore]
fn java_runs_confined() {
    let Some(jdk) = std::env::var_os("VIBE_TEST_JDK").map(PathBuf::from) else {
        eprintln!("VIBE_TEST_JDK nicht gesetzt – übersprungen");
        return;
    };
    let root = std::env::temp_dir().join(format!("vl-sandbox-e2e-{}", uuid::Uuid::new_v4().simple()));
    let (meta, store, java_root) = (root.join("meta"), root.join("store"), root.join("java"));
    let inst = root.join("instances").join("e2e");
    let other = root.join("instances").join("other").join("minecraft");
    let game = inst.join("minecraft");
    for d in [&meta.join("libraries"), &store, &java_root, &game.join("mods"), &game.join("saves"), &other] {
        std::fs::create_dir_all(d).unwrap();
    }
    // Probe-JAR: in den „Speicher“ bauen und per Hardlink in die Bibliotheken legen (wie der Launcher)
    let src = root.join("src");
    std::fs::create_dir_all(&src).unwrap();
    std::fs::write(src.join("Probe.java"), PROBE).unwrap();
    run(Command::new(jdk.join("bin").join("javac.exe")).arg("-d").arg(&src).arg(src.join("Probe.java")));
    let stored = store.join("probe.jar");
    run(Command::new(jdk.join("bin").join("jar.exe")).arg("cf").arg(&stored).arg("-C").arg(&src).arg("Probe.class"));
    let lib = meta.join("libraries").join("probe.jar");
    std::fs::hard_link(&stored, &lib).unwrap();
    // Geteilte Mod (> 64 KiB) auch in einer anderen Instanz
    std::fs::write(store.join("shared.jar"), vec![7u8; 70 * 1024]).unwrap();
    std::fs::hard_link(store.join("shared.jar"), game.join("mods").join("shared.jar")).unwrap();
    std::fs::hard_link(store.join("shared.jar"), other.join("shared.jar")).unwrap();
    let secret = root.join("secret.txt");
    std::fs::write(&secret, "geheim").unwrap();

    let iso = Isolated::for_instance(&inst);
    iso.create().unwrap();
    let java = jdk.join("bin").join("java.exe");
    let mut args = vec!["-cp".to_string(), lib.to_string_lossy().to_string(), "Probe".to_string()];
    args.extend([game.to_string_lossy().to_string(), secret.to_string_lossy().to_string(), other.to_string_lossy().to_string()]);
    let g = grants::compute(grants::Inputs {
        data_root: &root,
        meta: &meta,
        java_root: &java_root,
        java: &java,
        game_dir: &game,
        isolated: &iso,
        args: &args,
        extra_files: vec![],
        folders: &[],
    });
    let c = container("e2e-test-instance").unwrap();
    let rep = setup::ensure(&g, &setup::Ids { container: &c.sid, instance: &c.instance_cap }, &|p: &Path| eprintln!("einmalig: {}", p.display()));
    eprintln!("Warnungen: {:?}, gesperrt: {}", rep.warnings, rep.locked);
    assert_eq!(rep.locked, 1);
    let mut main = 2;
    let mut display = String::new();
    grants::insert_jvm_prop(&mut args, &mut display, "Probe", "user.home", &iso.home.to_string_lossy());
    main += 1;
    let _ = main;

    let rt = tokio::runtime::Runtime::new().unwrap();
    let out = rt.block_on(async {
        use tokio::io::AsyncReadExt;
        let sp = spawn::spawn(spawn::Request { program: &java, args: &args, cwd: &game, env: iso.env(), container_sid: &c.sid, capabilities: std::slice::from_ref(&c.instance_cap) }).unwrap();
        let mut text = String::new();
        sp.stdout.unwrap().read_to_string(&mut text).await.unwrap();
        let mut err = String::new();
        sp.stderr.unwrap().read_to_string(&mut err).await.unwrap();
        let code = sp.wait.await.unwrap();
        format!("{text}\n[exit {code:?}] {err}")
    });
    eprintln!("{out}");
    let ok = |n: &str| out.lines().any(|l| l.starts_with(&format!("OK {n} ")));
    let failed = |n: &str| out.lines().any(|l| l.starts_with(&format!("FAIL {n} ")));
    assert!(ok("home") && out.contains(&iso.home.to_string_lossy().to_string()), "user.home isoliert");
    assert!(ok("write-game"), "Instanzordner beschreibbar");
    assert!(ok("read-mod"), "geteilte Mod lesbar");
    assert!(failed("write-mod"), "geteilte Mod darf nicht beschreibbar sein");
    assert!(failed("read-other"), "fremde Datei darf nicht lesbar sein");
    assert!(failed("write-other-instance"), "andere Instanz darf nicht beschreibbar sein");
    assert!(ok("write-home"), "isoliertes Home beschreibbar");
    assert_eq!(std::fs::metadata(other.join("shared.jar")).unwrap().len(), 70 * 1024);
    // Zweiter Lauf: nichts mehr zu tun
    let rep = setup::ensure(&g, &setup::Ids { container: &c.sid, instance: &c.instance_cap }, &|p: &Path| panic!("unnötig: {}", p.display()));
    assert_eq!(rep.locked, 0);
    let _ = std::fs::remove_dir_all(&root);
}

/// Echtes Spiel aus einem Startplan (`VIBE_TEST_PLAN` = JSON mit root, meta, java_root, java, game, instance, args)
/// in der Sandbox starten und die Ausgabe zeigen; nach `VIBE_TEST_SECS` (Standard 90) wird es beendet.
#[test]
#[ignore]
fn game_from_plan() {
    let Some(file) = std::env::var_os("VIBE_TEST_PLAN") else {
        eprintln!("VIBE_TEST_PLAN nicht gesetzt – übersprungen");
        return;
    };
    let v: serde_json::Value = serde_json::from_str(&std::fs::read_to_string(file).unwrap()).unwrap();
    let p = |k: &str| PathBuf::from(v[k].as_str().unwrap());
    let mut args: Vec<String> = v["args"].as_array().unwrap().iter().map(|a| a.as_str().unwrap().to_string()).collect();
    let main = args.iter().position(|a| a == "-cp").map(|i| args[i + 2].clone()).unwrap_or_default();
    let (game, java) = (p("game"), p("java"));
    let iso = Isolated::for_instance(&p("instance"));
    iso.create().unwrap();
    let g = grants::compute(grants::Inputs {
        data_root: &p("root"),
        meta: &p("meta"),
        java_root: &p("java_root"),
        java: &java,
        game_dir: &game,
        isolated: &iso,
        args: &args,
        extra_files: vec![],
        folders: &[],
    });
    let c = container("e2e-game-plan").unwrap();
    let rep = setup::ensure(&g, &setup::Ids { container: &c.sid, instance: &c.instance_cap }, &|p: &Path| eprintln!("einmalig: {}", p.display()));
    eprintln!("Container {} – Warnungen: {:?}, gesperrt: {}, ohne Admin nicht auflistbar: {:?}", c.sid, rep.warnings, rep.locked, rep.unlistable);
    eprintln!("Maus-Recht ergänzt: {:?}", super::winsta::allow_cursor(&c.sid));
    let mut display = String::new();
    grants::apply_isolated_props(&mut args, &mut display, &main, &iso);
    let secs: u64 = std::env::var("VIBE_TEST_SECS").ok().and_then(|s| s.parse().ok()).unwrap_or(90);
    let rt = tokio::runtime::Runtime::new().unwrap();
    rt.block_on(async {
        use tokio::io::{AsyncBufReadExt, BufReader};
        let sp = spawn::spawn(spawn::Request { program: &java, args: &args, cwd: &game, env: iso.env(), container_sid: &c.sid, capabilities: std::slice::from_ref(&c.instance_cap) }).unwrap();
        let pid = sp.pid.unwrap();
        let mut out = BufReader::new(sp.stdout.unwrap()).lines();
        let mut err = BufReader::new(sp.stderr.unwrap()).lines();
        tokio::spawn(async move {
            while let Ok(Some(l)) = err.next_line().await {
                eprintln!("[err] {l}");
            }
        });
        tokio::spawn(async move {
            while let Ok(Some(l)) = out.next_line().await {
                eprintln!("{l}");
            }
        });
        match tokio::time::timeout(std::time::Duration::from_secs(secs), sp.wait).await {
            Ok(code) => eprintln!("=== beendet: {code:?}"),
            Err(_) => {
                eprintln!("=== läuft nach {secs}s noch – wird beendet");
                let _ = Command::new("taskkill").args(["/PID", &pid.to_string(), "/T", "/F"]).output();
            }
        }
    });
}
