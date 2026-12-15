//! Kann die Authlib im Klassenpfad auf eigene Hosts umgelenkt werden? Ab Authlib 2.x (Minecraft 1.16) liest
//! `EnvironmentParser` Properties `minecraft.api.<name>.host`. Welche, hängt von der Version ab (gemessen):
//! 4.x auth/account/session/services, 6.x session/services, 7.x–9.x session/services/profiles, 10.x discovery.
//! Fehlt eine davon, ignoriert die Authlib **alle** (das Spiel schickte dann das Schein-Token direkt an Mojang).
//! Deshalb werden genau die Namen aus der Klasse gelesen und gesetzt.
use parking_lot::Mutex;
use std::collections::HashMap;
use std::io::Read;
use std::path::{Path, PathBuf};

fn cache() -> &'static Mutex<HashMap<PathBuf, Vec<String>>> {
    static C: std::sync::OnceLock<Mutex<HashMap<PathBuf, Vec<String>>>> = std::sync::OnceLock::new();
    C.get_or_init(Default::default)
}

/// Namen `<name>` aus `minecraft.api.<name>.host` in den Bytes einer Klasse.
fn host_keys(bytes: &[u8]) -> Vec<String> {
    const P: &[u8] = b"minecraft.api.";
    let mut out: Vec<String> = Vec::new();
    for i in 0..bytes.len().saturating_sub(P.len()) {
        if &bytes[i..i + P.len()] != P {
            continue;
        }
        let rest = &bytes[i + P.len()..];
        let n = rest.iter().take_while(|b| b.is_ascii_lowercase()).count();
        if n > 0 && rest[n..].starts_with(b".host") {
            let k = String::from_utf8_lossy(&rest[..n]).to_string();
            if !out.contains(&k) {
                out.push(k);
            }
        }
    }
    out.sort();
    out
}

fn jar_keys(path: &Path) -> Vec<String> {
    if let Some(v) = cache().lock().get(path) {
        return v.clone();
    }
    let v = (|| {
        let mut zip = zip::ZipArchive::new(std::fs::File::open(path).ok()?).ok()?;
        let mut f = zip.by_name("com/mojang/authlib/EnvironmentParser.class").ok()?;
        let mut bytes = Vec::new();
        f.read_to_end(&mut bytes).ok()?;
        Some(host_keys(&bytes))
    })()
    .unwrap_or_default();
    cache().lock().insert(path.to_path_buf(), v.clone());
    v
}

/// Ziel hinter dem Proxy für eine Host-Property.
pub fn upstream(key: &str) -> Option<String> {
    Some(match key {
        "auth" => "authserver.mojang.com".into(),
        "account" | "profiles" => "api.mojang.com".into(),
        "session" => "sessionserver.mojang.com".into(),
        "services" => "api.minecraftservices.com".into(),
        "discovery" => format!("{}/minecraft/client", super::http::DISCOVERY),
        _ => return None,
    })
}

#[derive(Debug, PartialEq)]
pub enum Support {
    /// Keine Authlib im Klassenpfad
    Missing,
    /// Alte Authlib ohne Host-Properties (vor 1.16) oder ein unbekannter Name
    No,
    /// Diese Properties setzen: (Name, Ziel)
    Hosts(Vec<(String, String)>),
}

pub fn supports(args: &[String]) -> Support {
    let jars: Vec<PathBuf> = crate::sandbox::grants::arg_files(args)
        .into_iter()
        .filter(|p| {
            let s = p.to_string_lossy().to_ascii_lowercase();
            s.contains("authlib") && s.ends_with(".jar")
        })
        .collect();
    if jars.is_empty() {
        return Support::Missing;
    }
    // Die erste Authlib mit EnvironmentParser gewinnt (wie im Klassenpfad)
    let Some(keys) = jars.iter().map(|j| jar_keys(j)).find(|k| !k.is_empty()) else { return Support::No };
    let hosts: Option<Vec<(String, String)>> = keys.iter().map(|k| upstream(k).map(|u| (k.clone(), u))).collect();
    hosts.map(Support::Hosts).unwrap_or(Support::No)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn jar(dir: &Path, name: &str, class: Option<&[u8]>) -> PathBuf {
        let p = dir.join(name);
        let mut z = zip::ZipWriter::new(std::fs::File::create(&p).unwrap());
        if let Some(c) = class {
            z.start_file("com/mojang/authlib/EnvironmentParser.class", zip::write::SimpleFileOptions::default()).unwrap();
            z.write_all(c).unwrap();
        }
        z.start_file("x.txt", zip::write::SimpleFileOptions::default()).unwrap();
        z.finish().unwrap();
        p
    }

    #[test]
    fn detects_env_parser() {
        let dir = std::env::temp_dir().join(format!("vl-authlib-{}", uuid::Uuid::new_v4().simple()));
        std::fs::create_dir_all(&dir).unwrap();
        let new = jar(&dir, "authlib-7.0.61.jar", Some(b"\x00\x1bminecraft.api.session.host\x00\x1cminecraft.api.services.host\x00\x1cminecraft.api.profiles.host\x01minecraft.api.session.host"));
        let old = jar(&dir, "authlib-1.5.25.jar", None);
        let odd = jar(&dir, "authlib-99.jar", Some(b"minecraft.api.session.host minecraft.api.quantum.host"));
        let sep = if cfg!(windows) { ";" } else { ":" };
        let args = |p: &Path| vec!["-cp".to_string(), format!("/x/lwjgl.jar{sep}{}", p.display()), "Main".to_string()];
        let Support::Hosts(h) = supports(&args(&new)) else { panic!("Authlib 7 muss umlenkbar sein") };
        let keys: Vec<&str> = h.iter().map(|(k, _)| k.as_str()).collect();
        assert_eq!(keys, ["profiles", "services", "session"], "profiles fehlte in der ersten Version (Invalid session)");
        assert!(h.contains(&("profiles".to_string(), "api.mojang.com".to_string())));
        assert_eq!(supports(&args(&old)), Support::No);
        assert_eq!(supports(&args(&odd)), Support::No, "unbekannter Name: lieber kein Token-Schutz als kaputter Login");
        assert_eq!(supports(&["-cp".into(), "/x/a.jar".into()]), Support::Missing);
        let _ = std::fs::remove_dir_all(dir);
    }

    /// Alle Authlibs im Launcher-Speicher prüfen: `VIBE_TEST_META=<meta> cargo test --lib authlib::tests::real -- --ignored --nocapture`
    #[test]
    #[ignore]
    fn real_authlibs() {
        let Some(meta) = std::env::var_os("VIBE_TEST_META").map(PathBuf::from) else { return };
        for e in walkdir::WalkDir::new(meta.join("libraries/com/mojang/authlib")).into_iter().filter_map(Result::ok) {
            if e.path().extension().is_some_and(|x| x == "jar") {
                let args = vec!["-cp".to_string(), e.path().display().to_string()];
                eprintln!("{}: {:?}", e.file_name().to_string_lossy(), supports(&args));
            }
        }
    }
}
