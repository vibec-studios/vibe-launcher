//! Reine SDDL-Logik (ohne Win32-Aufrufe), damit sie testbar bleibt.
//!
//! Wichtig (gemessen): Im AppContainer wirken Deny-Einträge für Paket- oder Capability-SIDs nicht gegen eine
//! Freigabe über eine Capability. Gemeinsam genutzte Dateien (Hardlinks in den Speicher) werden deshalb nicht
//! per Deny geschützt, sondern bekommen eine feste DACL ohne Vererbung, in der App-SIDs nur lesen dürfen.

pub const READ_EXEC: u32 = 0x0012_00A9;
/// Lesen, Schreiben, Löschen, Ausführen, Unterordner löschen – ohne Rechte-/Besitzänderung
pub const MODIFY: u32 = 0x0013_01FF;
/// Ordner auflisten und durchqueren, Attribute lesen – ohne Dateien öffnen zu dürfen. Java (`toRealPath`, z. B. in
/// Fabric) braucht das für jeden Ordner auf dem Weg zu einer Datei, auch für `C:\` und das Benutzerprofil.
pub const LIST: u32 = 0x0010_00A1;
const WRITE_BITS: u32 = 0x2 | 0x4 | 0x10 | 0x100 | 0x40000 | 0x80000 | 0x1000_0000 | 0x4000_0000;

#[derive(Debug, Clone, PartialEq)]
pub struct Ace {
    pub kind: String,
    pub flags: String,
    pub mask: u32,
    pub object: String,
    pub inherit_object: String,
    pub account: String,
}

impl Ace {
    fn has_flag(&self, f: &str) -> bool {
        self.flags.as_bytes().chunks(2).any(|c| c == f.as_bytes())
    }

    fn without_flag(&self, f: &str) -> String {
        self.flags.as_bytes().chunks(2).filter(|c| *c != f.as_bytes()).map(|c| String::from_utf8_lossy(c).to_string()).collect()
    }

    fn to_sddl(&self, flags: &str) -> String {
        format!("({};{};0x{:x};{};{};{})", self.kind, flags, self.mask, self.object, self.inherit_object, self.account)
    }

    fn is_app(&self) -> bool {
        self.account == "AC" || self.account.starts_with("S-1-15-")
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct Dacl {
    pub flags: String,
    pub aces: Vec<Ace>,
}

fn right(code: &str) -> Option<u32> {
    Some(match code {
        "GA" | "FA" => 0x1F01FF,
        "GR" | "FR" => 0x120089,
        "GW" | "FW" => 0x120116,
        "GX" | "FX" => 0x1200A0,
        "SD" => 0x10000,
        "RC" => 0x20000,
        "WD" => 0x40000,
        "WO" => 0x80000,
        "CC" => 0x1,
        "DC" => 0x2,
        "LC" => 0x4,
        "SW" => 0x8,
        "RP" => 0x10,
        "WP" => 0x20,
        "DT" => 0x40,
        "LO" => 0x80,
        "CR" => 0x100,
        _ => return None,
    })
}

fn parse_mask(s: &str) -> Option<u32> {
    if let Some(hex) = s.strip_prefix("0x").or_else(|| s.strip_prefix("0X")) {
        return u32::from_str_radix(hex, 16).ok();
    }
    if s.len() % 2 != 0 {
        return None;
    }
    s.as_bytes().chunks(2).try_fold(0u32, |m, c| right(std::str::from_utf8(c).ok()?).map(|r| m | r))
}

/// Nur den DACL-Teil (`D:...`) lesen. `None` bei unbekannten Formen (z. B. bedingte ACEs).
pub fn parse(sddl: &str) -> Option<Dacl> {
    let d = sddl.split_once("D:")?.1;
    let start = d.find('(').unwrap_or(d.len());
    let flags = d[..start].to_string();
    let mut aces = Vec::new();
    let mut rest = &d[start..];
    while let Some(r) = rest.strip_prefix('(') {
        let end = r.find(')')?;
        let body = &r[..end];
        if body.contains('(') {
            return None;
        }
        let parts: Vec<&str> = body.split(';').collect();
        if parts.len() != 6 {
            return None;
        }
        aces.push(Ace {
            kind: parts[0].into(),
            flags: parts[1].into(),
            mask: parse_mask(parts[2])?,
            object: parts[3].into(),
            inherit_object: parts[4].into(),
            account: parts[5].into(),
        });
        rest = &r[end + 1..];
    }
    // SACL o. ä. hinter der DACL ignorieren wir nicht stillschweigend
    if !rest.is_empty() && !rest.starts_with("S:") {
        return None;
    }
    Some(Dacl { flags, aces })
}

/// Gewährt die DACL `sid` mindestens `mask` (bei Ordnern auf Wunsch mit Vererbung an Dateien und Unterordner)?
pub fn allows(sddl: &str, sid: &str, mask: u32, inherit: bool) -> bool {
    let Some(d) = parse(sddl) else { return false };
    let mine = |a: &&Ace| a.kind == "A" && a.account.eq_ignore_ascii_case(sid) && a.mask & mask == mask;
    // Windows trennt oft in „gilt hier“ (ohne IO) und „nur vererben“ (IO + OI/CI)
    let here = d.aces.iter().filter(mine).any(|a| !a.has_flag("IO"));
    let inherited = d.aces.iter().filter(mine).any(|a| a.has_flag("OI") && a.has_flag("CI"));
    here && (!inherit || inherited)
}

/// Explizites Allow-ACE ohne Vererbung ergänzen, in kanonischer Reihenfolge (nach den expliziten, vor den
/// geerbten Einträgen). Der Rest bleibt Zeichen für Zeichen erhalten (generische Rechte wie `GXGR` an
/// Nur-vererben-Einträgen, Flags wie `AI`). `None` bei unbekannten Formen.
pub fn add_ace(sddl: &str, sid: &str, mask: u32) -> Option<String> {
    let d = parse(sddl)?;
    let new = format!("(A;;0x{mask:x};;;{sid})");
    let dacl = sddl.find("D:")? + 2;
    let mut pos = dacl + d.flags.len();
    for a in &d.aces {
        if a.has_flag("ID") {
            break;
        }
        pos = sddl[pos..].find(')')? + pos + 1;
    }
    Some(format!("{}{new}{}", &sddl[..pos], &sddl[pos..]))
}

pub enum Lock {
    /// Schon geschützt und für `cap` lesbar
    Ok,
    /// Neue DACL (geschützt, nicht vererbt) setzen
    Rewrite(String),
    /// Nicht auswertbar
    Unknown,
}

/// Gemeinsam genutzte Datei sperren: Vererbung aus, App-SIDs nur lesen, `cap` darf lesen.
pub fn lock_shared(sddl: &str, cap: &str) -> Lock {
    let Some(d) = parse(sddl) else { return Lock::Unknown };
    let protected = d.flags.contains('P');
    let app_writes = d.aces.iter().any(|a| a.kind == "A" && a.is_app() && a.mask & WRITE_BITS != 0);
    let cap_reads = d.aces.iter().any(|a| a.kind == "A" && a.account.eq_ignore_ascii_case(cap) && a.mask & READ_EXEC == READ_EXEC);
    if protected && !app_writes && cap_reads {
        return Lock::Ok;
    }
    let mut deny = String::new();
    let mut allow = String::new();
    for a in &d.aces {
        let flags = a.without_flag("ID");
        let mut a = a.clone();
        if a.kind == "A" && a.is_app() {
            a.mask = READ_EXEC;
        }
        let out = a.to_sddl(&flags);
        if a.kind == "D" || a.kind == "OD" {
            deny.push_str(&out);
        } else if !allow.contains(&out) {
            allow.push_str(&out);
        }
    }
    if !cap_reads {
        allow.push_str(&format!("(A;;0x{READ_EXEC:x};;;{cap})"));
    }
    let ai = if d.flags.contains("AI") { "AI" } else { "" };
    Lock::Rewrite(format!("D:P{ai}{deny}{allow}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    const CAP: &str = "S-1-15-3-1024-1-2-3";

    #[test]
    fn masks() {
        assert_eq!(parse_mask("FA"), Some(0x1F01FF));
        assert_eq!(parse_mask("0x1200a9"), Some(READ_EXEC));
        assert_eq!(parse_mask("FRFX"), Some(0x1200A9));
        assert_eq!(parse_mask("ZZ"), None);
    }

    #[test]
    fn allows_checks_sid_mask_and_inheritance() {
        let s = format!("D:AI(A;OICIID;FA;;;SY)(A;OICI;0x1200a9;;;{CAP})(A;;FA;;;S-1-15-2-9)");
        assert!(allows(&s, CAP, READ_EXEC, true));
        assert!(!allows(&s, CAP, MODIFY, true));
        assert!(allows(&s, "S-1-15-2-9", READ_EXEC, false));
        assert!(!allows(&s, "S-1-15-2-9", READ_EXEC, true));
        assert!(!allows("D:(A;OICIIO;FA;;;S-1-15-2-9)", "S-1-15-2-9", READ_EXEC, false));
        let pf = "D:AI(A;ID;FA;;;SY)(A;ID;0x1200a9;;;AC)(A;OICIIOID;GXGR;;;AC)";
        assert!(allows(pf, "AC", READ_EXEC, true));
        assert!(!allows("D:AI(A;OICIIOID;GXGR;;;AC)", "AC", READ_EXEC, true));
    }

    #[test]
    fn add_ace_keeps_order_and_flags() {
        let s = "D:PAI(D;;FW;;;S-1-5-21-9)(A;OICI;FA;;;SY)(A;OICIID;FA;;;BA)";
        let out = add_ace(s, CAP, LIST).unwrap();
        assert_eq!(out, format!("D:PAI(D;;FW;;;S-1-5-21-9)(A;OICI;FA;;;SY)(A;;0x1000a1;;;{CAP})(A;OICIID;FA;;;BA)"));
        assert!(allows(&out, CAP, LIST, false));
        assert_eq!(add_ace("D:(A;;FA;;;SY)", CAP, LIST).unwrap(), format!("D:(A;;FA;;;SY)(A;;0x1000a1;;;{CAP})"));
        // C:\ wie ausgeliefert: generische Rechte und Flags bleiben exakt erhalten
        let root = "D:PAI(A;;LC;;;AU)(A;OICIIO;SDGXGWGR;;;AU)(A;OICI;FA;;;SY)";
        assert_eq!(add_ace(root, CAP, LIST).unwrap(), format!("{root}(A;;0x1000a1;;;{CAP})"));
        // C:\ mit LC für Authentifizierte Benutzer reicht im AppContainer nicht
        assert!(!allows("D:PAI(A;;LC;;;AU)", CAP, LIST, false));
    }

    #[test]
    fn lock_removes_inherited_app_write() {
        let s = format!("D:AI(D;;FW;;;S-1-5-21-9)(A;ID;FA;;;{CAP})(A;ID;FA;;;S-1-5-21-1)(A;ID;FA;;;SY)");
        let Lock::Rewrite(out) = lock_shared(&s, CAP) else { panic!("muss neu schreiben") };
        assert!(out.starts_with("D:PAI(D;;0x120116;;;S-1-5-21-9)"), "{out}");
        assert!(out.contains(&format!("(A;;0x1200a9;;;{CAP})")));
        assert!(out.contains("(A;;0x1f01ff;;;S-1-5-21-1)"));
        assert!(!out.contains(";ID;"));
        assert!(matches!(lock_shared(&out, CAP), Lock::Ok));
        // Andere Instanz: nur deren Lese-Eintrag kommt dazu
        let Lock::Rewrite(two) = lock_shared(&out, "S-1-15-3-1024-9") else { panic!() };
        assert!(two.contains("(A;;0x1200a9;;;S-1-15-3-1024-9)") && two.contains(&format!("(A;;0x1200a9;;;{CAP})")));
    }

    #[test]
    fn lock_adds_cap_and_protects() {
        let Lock::Rewrite(out) = lock_shared("D:(A;;FA;;;BA)", CAP) else { panic!() };
        assert_eq!(out, format!("D:P(A;;0x1f01ff;;;BA)(A;;0x1200a9;;;{CAP})"));
        assert!(matches!(lock_shared("D:(XA;;FA;;;BA;(x))", CAP), Lock::Unknown));
    }
}
