//! Minimales HTTP/1.1 für den lokalen Auth-Proxy (eine Anfrage je Verbindung, `Connection: close`).
use tokio::io::{AsyncBufReadExt, AsyncRead, AsyncReadExt, BufReader};

const MAX_HEAD: usize = 64 * 1024;
const MAX_BODY: usize = 2 * 1024 * 1024;

/// Hosts, die der Proxy weiterleitet (alles andere: 403, kein offenes Relay).
pub const HOSTS: &[&str] = &["authserver.mojang.com", "api.mojang.com", "sessionserver.mojang.com", "api.minecraftservices.com", "discovery.minecraftservices.com"];
pub const DISCOVERY: &str = "discovery.minecraftservices.com";

#[derive(Debug, Clone, PartialEq)]
pub struct Request {
    pub method: String,
    pub target: String,
    pub headers: Vec<(String, String)>,
    pub body: Vec<u8>,
}

impl Request {
    pub fn header(&self, name: &str) -> Option<&str> {
        self.headers.iter().find(|(k, _)| k.eq_ignore_ascii_case(name)).map(|(_, v)| v.as_str())
    }
}

fn bad(msg: &str) -> std::io::Error {
    std::io::Error::new(std::io::ErrorKind::InvalidData, msg.to_string())
}

pub async fn read_request<R: AsyncRead + Unpin>(r: R) -> std::io::Result<Request> {
    let mut r = BufReader::new(r);
    let mut head = Vec::new();
    loop {
        let n = r.read_until(b'\n', &mut head).await?;
        if n == 0 {
            return Err(bad("Verbindung vor Ende der Kopfzeilen geschlossen"));
        }
        if head.len() > MAX_HEAD {
            return Err(bad("Kopfzeilen zu groß"));
        }
        if head.ends_with(b"\r\n\r\n") || head.ends_with(b"\n\n") {
            break;
        }
    }
    let text = String::from_utf8_lossy(&head);
    let mut lines = text.lines();
    let mut first = lines.next().unwrap_or_default().split_whitespace();
    let (method, target) = (first.next().unwrap_or_default().to_string(), first.next().unwrap_or_default().to_string());
    if method.is_empty() || !target.starts_with('/') {
        return Err(bad("Ungültige Anfragezeile"));
    }
    let headers: Vec<(String, String)> =
        lines.filter_map(|l| l.split_once(':')).map(|(k, v)| (k.trim().to_string(), v.trim().to_string())).collect();
    let mut req = Request { method, target, headers, body: Vec::new() };
    if req.header("transfer-encoding").is_some_and(|v| v.to_ascii_lowercase().contains("chunked")) {
        loop {
            let mut size_line = String::new();
            r.read_line(&mut size_line).await?;
            let size = usize::from_str_radix(size_line.trim().split(';').next().unwrap_or("0"), 16).map_err(|_| bad("Ungültiger Chunk"))?;
            if size == 0 {
                let mut trailer = String::new();
                while r.read_line(&mut trailer).await? > 2 {
                    trailer.clear();
                }
                break;
            }
            if req.body.len() + size > MAX_BODY {
                return Err(bad("Anfrage zu groß"));
            }
            let start = req.body.len();
            req.body.resize(start + size + 2, 0);
            r.read_exact(&mut req.body[start..]).await?;
            req.body.truncate(start + size);
        }
    } else if let Some(len) = req.header("content-length").and_then(|v| v.parse::<usize>().ok()) {
        if len > MAX_BODY {
            return Err(bad("Anfrage zu groß"));
        }
        req.body.resize(len, 0);
        r.read_exact(&mut req.body).await?;
    }
    Ok(req)
}

/// `/<host>/<pfad>` → (`host`, `/<pfad>`), nur für erlaubte Hosts.
pub fn route(target: &str) -> Option<(&'static str, String)> {
    let rest = target.strip_prefix('/')?;
    let (host, path) = match rest.find(['/', '?']) {
        Some(i) => (&rest[..i], &rest[i..]),
        None => (rest, ""),
    };
    let host = HOSTS.iter().find(|h| h.eq_ignore_ascii_case(host))?;
    let path = if path.starts_with('?') || path.is_empty() { format!("/{path}") } else { path.to_string() };
    Some((host, path))
}

/// Mit Schein-Token gesperrte Aktionen: Namensänderung und Skin-/Cape-Änderungen.
pub fn blocked(method: &str, path: &str) -> bool {
    let p = path.split('?').next().unwrap_or(path).to_ascii_lowercase();
    let changes = !method.eq_ignore_ascii_case("GET") && !method.eq_ignore_ascii_case("HEAD");
    changes && ["/minecraft/profile/name/", "/minecraft/profile/skins", "/minecraft/profile/capes"].iter().any(|x| p.starts_with(x))
}

pub fn replace_all(hay: &[u8], from: &[u8], to: &[u8]) -> Option<Vec<u8>> {
    if from.is_empty() || hay.len() < from.len() {
        return None;
    }
    let mut out = Vec::with_capacity(hay.len());
    let mut i = 0;
    let mut hit = false;
    while i < hay.len() {
        if hay[i..].starts_with(from) {
            out.extend_from_slice(to);
            i += from.len();
            hit = true;
        } else {
            out.push(hay[i]);
            i += 1;
        }
    }
    hit.then_some(out)
}

/// Discovery-Dokument (Authlib ab 26.x): `uri`-Felder der bekannten Hosts auf den Proxy umbiegen.
/// `validUris` (Texturen) bleiben unverändert.
pub fn rewrite_discovery(body: &[u8], base: &str) -> Option<Vec<u8>> {
    fn walk(v: &mut serde_json::Value, base: &str) {
        match v {
            serde_json::Value::Object(map) => {
                for (k, child) in map.iter_mut() {
                    if k == "uri" {
                        if let Some(s) = child.as_str() {
                            if let Some(rest) = s.strip_prefix("https://") {
                                if route(&format!("/{rest}")).is_some() {
                                    *child = serde_json::Value::String(format!("{base}/{rest}"));
                                }
                            }
                        }
                    } else {
                        walk(child, base);
                    }
                }
            }
            serde_json::Value::Array(a) => a.iter_mut().for_each(|c| walk(c, base)),
            _ => {}
        }
    }
    let mut v: serde_json::Value = serde_json::from_slice(body).ok()?;
    walk(&mut v, base);
    serde_json::to_vec(&v).ok()
}

pub fn response(status: u16, headers: &[(String, String)], body: &[u8]) -> Vec<u8> {
    let reason = reqwest::StatusCode::from_u16(status).ok().and_then(|s| s.canonical_reason()).unwrap_or("Status");
    let mut out = format!("HTTP/1.1 {status} {reason}\r\n");
    for (k, v) in headers {
        out.push_str(&format!("{k}: {v}\r\n"));
    }
    out.push_str(&format!("Content-Length: {}\r\nConnection: close\r\n\r\n", body.len()));
    let mut bytes = out.into_bytes();
    bytes.extend_from_slice(body);
    bytes
}

/// Kopfzeilen, die nicht weitergereicht werden (Hop-by-Hop, Länge/Kodierung setzt der Proxy selbst).
pub fn hop(name: &str) -> bool {
    matches!(
        name.to_ascii_lowercase().as_str(),
        "host" | "connection" | "keep-alive" | "proxy-connection" | "proxy-authorization" | "te" | "trailer" | "transfer-encoding" | "upgrade" | "content-length" | "content-encoding" | "accept-encoding"
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn reads_fixed_and_chunked() {
        let raw = b"POST /sessionserver.mojang.com/session/minecraft/join HTTP/1.1\r\nContent-Length: 5\r\nHost: x\r\n\r\nhello";
        let r = read_request(&raw[..]).await.unwrap();
        assert_eq!((r.method.as_str(), r.body.as_slice()), ("POST", &b"hello"[..]));
        let raw = b"POST /a HTTP/1.1\r\nTransfer-Encoding: chunked\r\n\r\n3\r\nabc\r\n2\r\nde\r\n0\r\n\r\n";
        assert_eq!(read_request(&raw[..]).await.unwrap().body, b"abcde");
    }

    #[test]
    fn routes_only_known_hosts() {
        assert_eq!(route("/api.minecraftservices.com/player/attributes?x=1"), Some(("api.minecraftservices.com", "/player/attributes?x=1".into())));
        assert_eq!(route("/sessionserver.mojang.com"), Some(("sessionserver.mojang.com", "/".into())));
        assert_eq!(route("/evil.example.com/steal"), None);
        assert_eq!(route("/api.minecraftservices.com.evil.com/x"), None);
    }

    #[test]
    fn blocks_profile_changes() {
        assert!(blocked("PUT", "/minecraft/profile/name/NewName"));
        assert!(blocked("POST", "/minecraft/profile/skins"));
        assert!(blocked("DELETE", "/minecraft/profile/capes/active"));
        assert!(!blocked("GET", "/minecraft/profile"));
        assert!(!blocked("GET", "/minecraft/profile/name/x/available"));
        assert!(!blocked("POST", "/session/minecraft/join"));
    }

    #[test]
    fn discovery_rewrites_uri_but_not_textures() {
        let doc = br#"{"discovery":{"session":{"endpoints":{"join":{"uri":"https://sessionserver.mojang.com/session/minecraft/join"}}},
            "profiles":{"endpoints":{"getTexture":{"validUris":["https://textures.minecraft.net/texture/{t}"]}}},
            "signaling":{"endpoints":{"c":{"uri":"https://signaling.example.net/x"}}}}}"#;
        let out = String::from_utf8(rewrite_discovery(doc, "http://127.0.0.1:9").unwrap()).unwrap();
        assert!(out.contains("http://127.0.0.1:9/sessionserver.mojang.com/session/minecraft/join"));
        assert!(out.contains("https://textures.minecraft.net/texture/{t}"));
        assert!(out.contains("https://signaling.example.net/x"));
    }

    #[test]
    fn replaces_tokens() {
        assert_eq!(replace_all(b"{\"accessToken\":\"FAKE\"}", b"FAKE", b"REAL").unwrap(), b"{\"accessToken\":\"REAL\"}");
        assert_eq!(replace_all(b"nothing", b"FAKE", b"REAL"), None);
    }
}
