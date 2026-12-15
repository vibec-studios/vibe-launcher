//! Token-Schutz: Das Spiel bekommt ein Schein-Token. Die Authlib wird per System-Properties auf einen lokalen
//! Proxy umgelenkt, der das Schein-Token erst beim Weiterleiten an Mojang durch das echte ersetzt. Mods können das
//! echte Token so nicht abgreifen; Namens- und Skinänderungen über das Schein-Token sind gesperrt.
pub mod authlib;
pub mod http;
mod serve;

use crate::auth::LaunchAccount;
use crate::state::AppState;
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;

/// Schein-Tokens laufender Sitzungen werden so lange gehalten (auch über Launcher-Neustarts für weiterlaufende Spiele).
const KEEP_MS: i64 = 3 * 24 * 3600 * 1000;

#[derive(Debug, Clone, Serialize, Deserialize)]
struct Entry {
    /// Minecraft-UUID ohne Bindestriche
    uuid: String,
    created_ms: i64,
}

#[derive(Debug, Default, Serialize, Deserialize)]
struct Saved {
    port: u16,
    tokens: HashMap<String, Entry>,
}

type TokenSource = Arc<dyn Fn(String) -> std::pin::Pin<Box<dyn std::future::Future<Output = Option<String>> + Send>> + Send + Sync>;

pub struct Proxy {
    pub port: u16,
    file: PathBuf,
    tokens: Mutex<HashMap<String, Entry>>,
    /// Liefert das echte Token zu einer UUID (`None` nur in Tests). Als Funktion, damit Tests den Auth-Code nicht
    /// einbinden müssen.
    source: Option<TokenSource>,
    client: reqwest::Client,
}

static PROXY: tokio::sync::OnceCell<Arc<Proxy>> = tokio::sync::OnceCell::const_new();

fn state_file(state: &AppState) -> PathBuf {
    state.paths.root.join("sandbox").join("authproxy.json")
}

fn load(file: &std::path::Path) -> Saved {
    let mut s: Saved = std::fs::read(file).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default();
    let now = crate::util::now_ms();
    s.tokens.retain(|_, e| now - e.created_ms < KEEP_MS);
    s
}

/// Proxy starten (einmal je Launcher-Prozess). Nutzt wenn möglich den zuletzt verwendeten Port, damit
/// Spiele, die einen Launcher-Neustart überleben, weiter beitreten können.
pub async fn ensure(state: &AppState) -> std::io::Result<Arc<Proxy>> {
    PROXY
        .get_or_try_init(|| async {
            let file = state_file(state);
            let saved = load(&file);
            let listener = match tokio::net::TcpListener::bind(("127.0.0.1", saved.port)).await {
                Ok(l) if saved.port != 0 => l,
                _ => tokio::net::TcpListener::bind(("127.0.0.1", 0)).await?,
            };
            let port = listener.local_addr()?.port();
            let proxy = Arc::new(Proxy { port, file, tokens: Mutex::new(saved.tokens), source: Some(token_source(state)), client: client()? });
            proxy.save();
            tracing::info!("Token-Schutz: Auth-Proxy auf 127.0.0.1:{port}");
            tauri::async_runtime::spawn(serve::run(proxy.clone(), listener));
            Ok(proxy)
        })
        .await
        .cloned()
}

/// Beim Launcher-Start: Proxy wieder bereitstellen, falls noch Spiele mit Schein-Token laufen könnten.
pub fn resume(state: &AppState) {
    if load(&state_file(state)).tokens.is_empty() {
        return;
    }
    let state = state.clone();
    tauri::async_runtime::spawn(async move {
        if let Err(e) = ensure(&state).await {
            tracing::warn!("Token-Schutz: Auth-Proxy nicht startbar: {e}");
        }
    });
}

/// Echtes, gültiges Token des Accounts (frischt bei Bedarf auf).
fn token_source(state: &AppState) -> TokenSource {
    let state = state.clone();
    Arc::new(move |uuid: String| {
        let state = state.clone();
        Box::pin(async move {
            let id = state.auth.list().into_iter().find(|a| a.uuid.replace('-', "").eq_ignore_ascii_case(&uuid))?.id;
            match state.auth.online_account(&state, Some(&id)).await {
                Ok(a) => Some(a.access_token),
                Err(e) => {
                    tracing::warn!("Token-Schutz: kein gültiges Token für {uuid}: {e}");
                    None
                }
            }
        })
    })
}

fn client() -> std::io::Result<reqwest::Client> {
    reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(30))
        .user_agent(format!("vibe-launcher-authproxy/{}", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(std::io::Error::other)
}

fn random_b64(n: usize) -> String {
    use base64::Engine;
    let mut bytes = vec![0u8; n];
    ring::rand::SecureRandom::fill(&ring::rand::SystemRandom::new(), &mut bytes).expect("Zufallszahlen");
    base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(bytes)
}

/// Schein-Token: Kopf und Nutzdaten des echten JWT (enthalten nichts Geheimes, manche Mods lesen sie aus),
/// aber eine zufällige Signatur. Ohne Signatur akzeptiert Mojang das Token nicht.
pub fn fake_token(real: &str) -> String {
    let parts: Vec<&str> = real.split('.').collect();
    if parts.len() == 3 && parts.iter().all(|p| !p.is_empty()) {
        format!("{}.{}.{}", parts[0], parts[1], random_b64(32))
    } else {
        format!("vibe.{}", random_b64(32))
    }
}

impl Proxy {
    fn save(&self) {
        let saved = Saved { port: self.port, tokens: self.tokens.lock().clone() };
        if let Some(dir) = self.file.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        if let Err(e) = crate::util::write_json_atomic(&self.file, &saved) {
            tracing::warn!("Token-Schutz: {} nicht gespeichert: {e}", self.file.display());
        }
    }

    pub fn base(&self) -> String {
        format!("http://127.0.0.1:{}", self.port)
    }

    pub fn register(&self, acc: &LaunchAccount) -> String {
        let fake = fake_token(&acc.access_token);
        let now = crate::util::now_ms();
        {
            let mut t = self.tokens.lock();
            t.retain(|_, e| now - e.created_ms < KEEP_MS);
            t.insert(fake.clone(), Entry { uuid: acc.uuid.replace('-', "").to_ascii_lowercase(), created_ms: now });
        }
        self.save();
        fake
    }

    fn known(&self) -> Vec<(String, String)> {
        self.tokens.lock().iter().map(|(k, e)| (k.clone(), e.uuid.clone())).collect()
    }

    async fn real_token(&self, uuid: &str) -> Option<String> {
        let f = self.source.clone()?;
        f(uuid.to_string()).await
    }
}

/// Startbefehl umstellen: echtes Token durch das Schein-Token ersetzen, Authlib auf den Proxy lenken.
pub fn apply(plan: &mut crate::minecraft::launch::LaunchPlan, main_class: &str, real: &str, fake: &str, base: &str) {
    for a in plan.args.iter_mut() {
        if a.contains(real) {
            *a = a.replace(real, fake);
        }
    }
    let props = [
        ("minecraft.api.auth.host", format!("{base}/authserver.mojang.com")),
        ("minecraft.api.account.host", format!("{base}/api.mojang.com")),
        ("minecraft.api.session.host", format!("{base}/sessionserver.mojang.com")),
        ("minecraft.api.services.host", format!("{base}/api.minecraftservices.com")),
        ("minecraft.api.discovery.host", format!("{base}/{}/minecraft/client", http::DISCOVERY)),
    ];
    for (k, v) in props {
        crate::sandbox::grants::insert_jvm_prop(&mut plan.args, &mut plan.display, main_class, k, &v);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fake_keeps_jwt_shape_but_not_signature() {
        let real = "eyJhbGciOiJIUzI1NiJ9.eyJ4dWlkIjoiMSJ9.SECRETSIGNATURE";
        let fake = fake_token(real);
        let p: Vec<&str> = fake.split('.').collect();
        assert_eq!((p[0], p[1]), ("eyJhbGciOiJIUzI1NiJ9", "eyJ4dWlkIjoiMSJ9"));
        assert!(!fake.contains("SECRETSIGNATURE") && p[2].len() >= 40);
        assert_ne!(fake_token(real), fake);
        assert!(fake_token("opaque").starts_with("vibe."));
    }

    /// Echter Netzwerktest gegen Mojang: `cargo test --lib authproxy::tests::live -- --ignored`
    #[tokio::test]
    #[ignore]
    async fn live_proxy_roundtrip() {
        let listener = tokio::net::TcpListener::bind(("127.0.0.1", 0)).await.unwrap();
        let port = listener.local_addr().unwrap().port();
        let file = std::env::temp_dir().join(format!("vl-proxy-{}.json", uuid::Uuid::new_v4().simple()));
        let proxy = Arc::new(Proxy { port, file: file.clone(), tokens: Mutex::new(HashMap::new()), source: None, client: client().unwrap() });
        tokio::spawn(serve::run(proxy.clone(), listener));
        let acc = LaunchAccount { username: "x".into(), uuid: "00000000000000000000000000000001".into(), access_token: "a.b.REALSIGNATURE_LONG_ENOUGH".into(), user_type: "msa".into(), xuid: None, client_id: None };
        let fake = proxy.register(&acc);
        let base = proxy.base();
        let c = reqwest::Client::new();
        let doc = c.get(format!("{base}/discovery.minecraftservices.com/minecraft/client")).send().await.unwrap();
        assert_eq!(doc.status(), 200);
        let doc = doc.text().await.unwrap();
        assert!(doc.contains(&format!("{base}/sessionserver.mojang.com/session/minecraft/join")), "{doc}");
        assert!(doc.contains("https://textures.minecraft.net/texture/"));
        // Öffentliche Abfrage ohne Token läuft durch
        let keys = c.get(format!("{base}/api.minecraftservices.com/publickeys")).send().await.unwrap();
        assert_eq!(keys.status(), 200);
        // Mit Schein-Token: erkannt, ohne Launcher-Zustand kein echtes Token -> 503
        let join = c.post(format!("{base}/sessionserver.mojang.com/session/minecraft/join")).body(format!("{{\"accessToken\":\"{fake}\"}}")).send().await.unwrap();
        assert_eq!(join.status(), 503);
        let rename = c.put(format!("{base}/api.minecraftservices.com/minecraft/profile/name/Neu")).bearer_auth(&fake).send().await.unwrap();
        assert_eq!(rename.status(), 403);
        let evil = c.get(format!("{base}/example.com/")).send().await.unwrap();
        assert_eq!(evil.status(), 403);
        let _ = std::fs::remove_file(file);
    }

    #[test]
    fn apply_swaps_token_and_sets_hosts() {
        let mut plan = crate::minecraft::launch::LaunchPlan {
            program: "java".into(),
            args: vec!["-Xmx1G".into(), "Main".into(), "--accessToken".into(), "REALTOKEN123".into(), "--session".into(), "token:REALTOKEN123:abc".into()],
            env: Default::default(),
            cwd: ".".into(),
            display: "java -Xmx1G Main --accessToken ••••••".into(),
        };
        apply(&mut plan, "Main", "REALTOKEN123", "FAKE", "http://127.0.0.1:5");
        assert!(!plan.args.iter().any(|a| a.contains("REALTOKEN123")));
        assert_eq!(plan.args[plan.args.len() - 1], "token:FAKE:abc");
        assert!(plan.args.contains(&"-Dminecraft.api.session.host=http://127.0.0.1:5/sessionserver.mojang.com".to_string()));
        assert!(plan.args.contains(&"-Dminecraft.api.discovery.host=http://127.0.0.1:5/discovery.minecraftservices.com/minecraft/client".to_string()));
        let main = plan.args.iter().position(|a| a == "Main").unwrap();
        assert!(plan.args[..main].iter().filter(|a| a.starts_with("-Dminecraft.api.")).count() == 5);
    }
}
