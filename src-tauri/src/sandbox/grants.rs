//! Welche Pfade der Spielprozess in der Sandbox braucht (plattformunabhängig berechnet).
use std::path::{Path, PathBuf};

#[derive(Debug, Default, Clone, PartialEq)]
pub struct Grants {
    /// Lesen + Ausführen, rekursiv, für alle sandboxierten Instanzen (Spieldateien, Java)
    pub read_dirs: Vec<PathBuf>,
    /// Einzelne Dateien lesen (Klassenpfad, Java-Agents). Nötig, weil per Hardlink abgelegte Dateien die
    /// Rechte des Ordners nicht erben.
    pub read_files: Vec<PathBuf>,
    /// Lesen + Schreiben, rekursiv, nur für diese Instanz
    pub write_dirs: Vec<PathBuf>,
    /// Vom Nutzer freigegebene Ordner (Pfad, schreiben)
    pub user_folders: Vec<(PathBuf, bool)>,
    /// Instanzordner, in dem gemeinsam genutzte Dateien (Hardlink-Speicher) schreibgeschützt werden
    pub game_dir: PathBuf,
}

/// Abgeschottete Ordner einer Instanz: `instances/<id>/sandbox/{home,temp}`.
pub struct Isolated {
    pub root: PathBuf,
    pub home: PathBuf,
    pub temp: PathBuf,
}

impl Isolated {
    pub fn for_instance(instance_dir: &Path) -> Isolated {
        let root = instance_dir.join("sandbox");
        Isolated { home: root.join("home"), temp: root.join("temp"), root }
    }

    pub fn create(&self) -> std::io::Result<()> {
        for d in [self.home.join("AppData").join("Roaming"), self.home.join("AppData").join("Local"), self.temp.clone()] {
            std::fs::create_dir_all(d)?;
        }
        Ok(())
    }

    /// Umgebungsvariablen, die auf die abgeschotteten Ordner zeigen.
    pub fn env(&self) -> Vec<(String, String)> {
        let s = |p: &Path| p.to_string_lossy().to_string();
        vec![
            ("USERPROFILE".into(), s(&self.home)),
            ("HOME".into(), s(&self.home)),
            ("APPDATA".into(), s(&self.home.join("AppData").join("Roaming"))),
            ("LOCALAPPDATA".into(), s(&self.home.join("AppData").join("Local"))),
            ("TEMP".into(), s(&self.temp)),
            ("TMP".into(), s(&self.temp)),
            ("INSIDE_VIBE_SANDBOX".into(), "1".into()),
        ]
    }
}

/// Pfade aus den Startargumenten: Klassenpfad/Modulpfad und `-javaagent:`-JARs.
pub fn arg_files(args: &[String]) -> Vec<PathBuf> {
    let sep = if cfg!(windows) { ';' } else { ':' };
    let mut out = Vec::new();
    let mut it = args.iter().peekable();
    while let Some(a) = it.next() {
        if matches!(a.as_str(), "-cp" | "-classpath" | "--class-path" | "-p" | "--module-path") {
            if let Some(v) = it.next() {
                out.extend(v.split(sep).filter(|s| !s.is_empty()).map(PathBuf::from));
            }
        } else if let Some(rest) = a.strip_prefix("-javaagent:") {
            let path = rest.split_once('=').map(|(p, _)| p).unwrap_or(rest);
            out.push(PathBuf::from(path));
        }
    }
    out
}

/// Java-Home zu `.../bin/java(w).exe`.
pub fn java_home(java: &Path) -> Option<PathBuf> {
    let bin = java.parent()?;
    if !bin.file_name()?.to_string_lossy().eq_ignore_ascii_case("bin") {
        return None;
    }
    bin.parent().map(Path::to_path_buf)
}

pub struct Inputs<'a> {
    pub data_root: &'a Path,
    pub meta: &'a Path,
    pub java_root: &'a Path,
    pub java: &'a Path,
    pub game_dir: &'a Path,
    pub isolated: &'a Isolated,
    pub args: &'a [String],
    pub extra_files: Vec<PathBuf>,
    pub folders: &'a [crate::sandbox::SandboxFolder],
}

pub fn compute(i: Inputs) -> Grants {
    let mut read_dirs = vec![i.meta.to_path_buf(), i.java_root.to_path_buf(), i.data_root.join("tools")];
    if let Some(home) = java_home(i.java).filter(|h| !h.starts_with(i.java_root)) {
        read_dirs.push(home);
    }
    let inside = |p: &Path| read_dirs.iter().any(|d| p.starts_with(d)) || p.starts_with(i.game_dir);
    let mut read_files: Vec<PathBuf> = Vec::new();
    for f in arg_files(i.args).into_iter().chain(i.extra_files) {
        // Dateien im Spiel-/Metaordner werden ebenfalls geprüft: dort liegen Hardlinks auf den Speicher
        if f.is_absolute() && !read_files.contains(&f) && (inside(&f) || f.is_file()) {
            read_files.push(f);
        }
    }
    let user_folders = i
        .folders
        .iter()
        .filter(|f| crate::sandbox::folder_check(Path::new(&f.path), f.write, i.data_root, true).is_none())
        .map(|f| (PathBuf::from(&f.path), f.write))
        .collect();
    Grants {
        read_dirs,
        read_files,
        write_dirs: vec![i.game_dir.to_path_buf(), i.isolated.root.clone()],
        user_folders,
        game_dir: i.game_dir.to_path_buf(),
    }
}

/// JVM-Argument vor der Hauptklasse einfügen, wenn der Nutzer es nicht selbst setzt.
pub fn insert_jvm_prop(args: &mut Vec<String>, display: &mut String, main_class: &str, key: &str, value: &str) {
    if args.iter().any(|a| a.starts_with(&format!("-D{key}="))) {
        return;
    }
    let Some(i) = args.iter().position(|a| a == main_class) else { return };
    let arg = format!("-D{key}={value}");
    let shown = if arg.contains(' ') { format!("\"{arg}\"") } else { arg.clone() };
    *display = display.replacen(&format!(" {main_class}"), &format!(" {shown} {main_class}"), 1);
    args.insert(i, arg);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classpath_and_agents() {
        let sep = if cfg!(windows) { ";" } else { ":" };
        let args = vec![
            "-Xmx2G".to_string(),
            "-javaagent:/a/agent.jar=/x/.vibe".to_string(),
            "-cp".to_string(),
            format!("/l/a.jar{sep}/l/b.jar"),
            "Main".to_string(),
        ];
        let f = arg_files(&args);
        assert_eq!(f, vec![PathBuf::from("/a/agent.jar"), PathBuf::from("/l/a.jar"), PathBuf::from("/l/b.jar")]);
    }

    #[test]
    fn java_home_from_exe() {
        assert_eq!(java_home(Path::new("/j/jdk/bin/java.exe")), Some(PathBuf::from("/j/jdk")));
        assert_eq!(java_home(Path::new("/usr/local/java")), None);
    }

    #[test]
    fn jvm_prop_before_main_class_once() {
        let mut args = vec!["-Xmx1G".to_string(), "Main".to_string(), "--x".to_string()];
        let mut display = "java -Xmx1G Main --x".to_string();
        insert_jvm_prop(&mut args, &mut display, "Main", "user.home", "C:/h h");
        insert_jvm_prop(&mut args, &mut display, "Main", "user.home", "C:/other");
        assert_eq!(args, vec!["-Xmx1G", "-Duser.home=C:/h h", "Main", "--x"]);
        assert_eq!(display, "java -Xmx1G \"-Duser.home=C:/h h\" Main --x");
    }
}
