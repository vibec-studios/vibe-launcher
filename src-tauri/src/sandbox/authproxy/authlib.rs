//! Kann die Authlib im Klassenpfad auf eigene Hosts umgelenkt werden? Ab Authlib 2.x (Minecraft 1.16) liest
//! `EnvironmentParser` die Properties `minecraft.api.*.host`, ab 10.x `minecraft.api.discovery.host`.
use parking_lot::Mutex;
use std::collections::HashMap;
use std::io::Read;
use std::path::{Path, PathBuf};

fn cache() -> &'static Mutex<HashMap<PathBuf, bool>> {
    static C: std::sync::OnceLock<Mutex<HashMap<PathBuf, bool>>> = std::sync::OnceLock::new();
    C.get_or_init(Default::default)
}

fn jar_supports(path: &Path) -> bool {
    if let Some(v) = cache().lock().get(path) {
        return *v;
    }
    let v = (|| {
        let mut zip = zip::ZipArchive::new(std::fs::File::open(path).ok()?).ok()?;
        let mut f = zip.by_name("com/mojang/authlib/EnvironmentParser.class").ok()?;
        let mut bytes = Vec::new();
        f.read_to_end(&mut bytes).ok()?;
        Some(bytes.windows(14).any(|w| w == b"minecraft.api."))
    })()
    .unwrap_or(false);
    cache().lock().insert(path.to_path_buf(), v);
    v
}

/// `None`: keine Authlib gefunden, sonst ob sie umlenkbar ist.
pub fn supports(args: &[String]) -> Option<bool> {
    let jars: Vec<PathBuf> = crate::sandbox::grants::arg_files(args)
        .into_iter()
        .filter(|p| {
            let s = p.to_string_lossy().to_ascii_lowercase();
            s.contains("authlib") && s.ends_with(".jar")
        })
        .collect();
    if jars.is_empty() {
        return None;
    }
    Some(jars.iter().any(|j| jar_supports(j)))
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
        let new = jar(&dir, "authlib-6.0.58.jar", Some(b"\x00minecraft.api.session.host\x00"));
        let old = jar(&dir, "authlib-1.5.25.jar", None);
        let sep = if cfg!(windows) { ";" } else { ":" };
        let args = |p: &Path| vec!["-cp".to_string(), format!("/x/lwjgl.jar{sep}{}", p.display()), "Main".to_string()];
        assert_eq!(supports(&args(&new)), Some(true));
        assert_eq!(supports(&args(&old)), Some(false));
        assert_eq!(supports(&["-cp".into(), "/x/a.jar".into()]), None);
        let _ = std::fs::remove_dir_all(dir);
    }
}
