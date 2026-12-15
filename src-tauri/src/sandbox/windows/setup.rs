//! Rechte vor dem Start setzen. Teure Schritte (rekursives Vererben) laufen nur einmal je Ordner; danach
//! reicht ein Blick auf die DACL des Ordners.
use super::acl;
use crate::sandbox::grants::Grants;
use crate::sandbox::sddl::{self, Lock, LIST, MODIFY, READ_EXEC};
use std::path::{Path, PathBuf};

pub struct Ids<'a> {
    /// AppContainer (gemeinsam für alle Instanzen): Spieldateien, Java, freigegebene Ordner
    pub container: &'a str,
    /// Capability dieser Instanz: nur ihr eigener Ordner
    pub instance: &'a str,
}

#[derive(Default)]
pub struct Report {
    pub warnings: Vec<String>,
    /// Ordner, die gerade zum ersten Mal (rekursiv) freigegeben wurden
    pub first_time: Vec<String>,
    pub locked: usize,
    /// Ordner auf dem Weg, die der Container nicht auflisten darf und die der Launcher ohne Administratorrechte
    /// nicht freigeben kann (z. B. `C:\`, `C:\Users`)
    pub unlistable: Vec<PathBuf>,
}

/// Darf der Container den Ordner auflisten?
pub fn listable(path: &Path, container: &str) -> bool {
    acl::read_sddl(path).is_ok_and(|s| sddl::allows(&s, container, LIST, false) || sddl::allows(&s, "AC", LIST, false))
}

/// Auflisten erlauben (nur dieser Ordner, ohne Vererbung und ohne den Baum darunter anzufassen).
pub fn allow_list(path: &Path, container: &str) -> std::io::Result<()> {
    let current = acl::read_sddl(path)?;
    if sddl::allows(&current, container, LIST, false) || sddl::allows(&current, "AC", LIST, false) {
        return Ok(());
    }
    let next = sddl::add_ace(&current, container, LIST).ok_or_else(|| std::io::Error::other("Rechte nicht auswertbar"))?;
    acl::write_sddl_here(path, &next)
}

fn ensure_ancestors(g: &Grants, container: &str, rep: &mut Report) {
    for a in g.ancestors().into_iter().filter(|a| a.is_dir()) {
        if allow_list(&a, container).is_err() {
            rep.unlistable.push(a);
        }
    }
}

fn ensure_dir(path: &Path, sid: &str, mask: u32, rep: &mut Report, on_slow: &dyn Fn(&Path)) {
    if !path.is_dir() {
        return;
    }
    match acl::read_sddl(path) {
        Ok(s) if sddl::allows(&s, sid, mask, true) => return,
        // Systemordner (z. B. Java unter Programme) sind für alle Apps lesbar
        Ok(s) if mask == READ_EXEC && sddl::allows(&s, "AC", READ_EXEC, true) => return,
        Ok(_) => {}
        Err(e) => {
            rep.warnings.push(format!("Rechte von {} nicht lesbar: {e}", path.display()));
            return;
        }
    }
    on_slow(path);
    match acl::grant(path, sid, mask, true) {
        Ok(()) => rep.first_time.push(path.display().to_string()),
        Err(e) => rep.warnings.push(format!("Zugriff auf {} nicht freigegeben: {e}", path.display())),
    }
}

fn ensure_file(path: &Path, sid: &str, rep: &mut Report) {
    match acl::read_sddl(path) {
        Ok(s) if sddl::allows(&s, sid, READ_EXEC, false) || sddl::allows(&s, "AC", READ_EXEC, false) => {}
        Ok(_) => {
            if let Err(e) = acl::grant(path, sid, READ_EXEC, false) {
                rep.warnings.push(format!("{} nicht lesbar freigegeben: {e}", path.display()));
            }
        }
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
        Err(e) => rep.warnings.push(format!("Rechte von {} nicht lesbar: {e}", path.display())),
    }
}

/// Dateien, die der Speicher per Hardlink mit anderen Instanzen und Snapshots teilt, schreibschützen.
/// Sonst könnte eine Mod über ihre eigene JAR die gleiche Datei in allen anderen Instanzen verändern.
fn lock_shared(game_dir: &Path, cap: &str, rep: &mut Report) {
    use crate::storage::store::{shareable, MIN_SIZE};
    for e in walkdir::WalkDir::new(game_dir).follow_links(false).into_iter().filter_map(Result::ok) {
        if !e.file_type().is_file() || !shareable(e.path()) || e.metadata().map(|m| m.len() < MIN_SIZE).unwrap_or(true) {
            continue;
        }
        let path = e.path();
        let Ok(current) = acl::read_sddl(path) else { continue };
        match sddl::lock_shared(&current, cap) {
            Lock::Ok => {}
            Lock::Rewrite(next) => match acl::write_protected_sddl(path, &next) {
                Ok(()) => rep.locked += 1,
                Err(e) => rep.warnings.push(format!("{} nicht schreibgeschützt: {e}", path.display())),
            },
            Lock::Unknown => rep.warnings.push(format!("Rechte von {} nicht auswertbar", path.display())),
        }
    }
}

pub fn ensure(g: &Grants, ids: &Ids, on_slow: &dyn Fn(&Path)) -> Report {
    let mut rep = Report::default();
    for d in &g.read_dirs {
        ensure_dir(d, ids.container, READ_EXEC, &mut rep, on_slow);
    }
    for d in &g.write_dirs {
        ensure_dir(d, ids.instance, MODIFY, &mut rep, on_slow);
    }
    for (d, write) in &g.user_folders {
        ensure_dir(d, ids.container, if *write { MODIFY } else { READ_EXEC }, &mut rep, on_slow);
    }
    for f in &g.read_files {
        ensure_file(f, ids.container, &mut rep);
    }
    lock_shared(&g.game_dir, ids.instance, &mut rep);
    ensure_ancestors(g, ids.container, &mut rep);
    rep
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn allow_list_keeps_existing_dacl() {
        let dir = std::env::temp_dir().join(format!("vl-list-{}", uuid::Uuid::new_v4().simple()));
        std::fs::create_dir_all(&dir).unwrap();
        let before = acl::read_sddl(&dir).unwrap();
        let sid = "S-1-15-2-1-2-3-4-5-6-7";
        allow_list(&dir, sid).unwrap();
        let after = acl::read_sddl(&dir).unwrap();
        assert!(listable(&dir, sid));
        assert_eq!(after.replace(&format!("(A;;0x1000a1;;;{sid})"), ""), before, "nur das neue ACE darf dazukommen");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
