use super::http::{self, Request};
use super::Proxy;
use std::sync::Arc;
use tokio::io::AsyncWriteExt;

pub(super) async fn run(proxy: Arc<Proxy>, listener: tokio::net::TcpListener) {
    loop {
        let (mut sock, peer) = match listener.accept().await {
            Ok(c) => c,
            Err(e) => {
                tracing::warn!("Token-Schutz: Annehmen fehlgeschlagen: {e}");
                tokio::time::sleep(std::time::Duration::from_millis(200)).await;
                continue;
            }
        };
        if !peer.ip().is_loopback() {
            continue;
        }
        let proxy = proxy.clone();
        // Läuft bereits in der Tokio-Laufzeit von Tauri (siehe `ensure`)
        tokio::spawn(async move {
            let (rd, mut wr) = sock.split();
            let out = match tokio::time::timeout(std::time::Duration::from_secs(30), http::read_request(rd)).await {
                Ok(Ok(req)) => handle(&proxy, req).await,
                Ok(Err(e)) => error(400, &e.to_string()),
                Err(_) => return,
            };
            let _ = wr.write_all(&out).await;
            let _ = wr.shutdown().await;
        });
    }
}

fn error(status: u16, msg: &str) -> Vec<u8> {
    let body = serde_json::json!({ "error": "VibeLauncherSandbox", "errorMessage": msg }).to_string();
    http::response(status, &[("Content-Type".into(), "application/json".into())], body.as_bytes())
}

/// Schein-Token in Kopfzeilen oder Inhalt finden: (Schein-Token, UUID).
fn find_fake(proxy: &Proxy, req: &Request) -> Option<(String, String)> {
    proxy.known().into_iter().find(|(fake, _)| {
        req.headers.iter().any(|(_, v)| v.contains(fake.as_str())) || req.body.windows(fake.len()).any(|w| w == fake.as_bytes())
    })
}

async fn handle(proxy: &Proxy, mut req: Request) -> Vec<u8> {
    let Some((host, path)) = http::route(&req.target) else {
        return error(403, "Ziel nicht erlaubt");
    };
    let mut real_token = None;
    if let Some((fake, uuid)) = find_fake(proxy, &req) {
        if http::blocked(&req.method, &path) {
            tracing::warn!("Token-Schutz: {} {path} aus dem Spiel blockiert", req.method);
            return error(403, "Vom Vibe Launcher blockiert: Namens- und Skinänderungen sind aus dem Spiel heraus gesperrt.");
        }
        let Some(real) = proxy.real_token(&uuid).await else {
            return error(503, "Kein gültiges Minecraft-Token – bitte im Launcher neu anmelden.");
        };
        for (_, v) in req.headers.iter_mut() {
            if v.contains(&fake) {
                *v = v.replace(&fake, &real);
            }
        }
        if let Some(b) = http::replace_all(&req.body, fake.as_bytes(), real.as_bytes()) {
            req.body = b;
        }
        real_token = Some((fake, real));
    }
    let Ok(method) = reqwest::Method::from_bytes(req.method.as_bytes()) else {
        return error(405, "Methode nicht unterstützt");
    };
    let mut rb = proxy.client.request(method, format!("https://{host}{path}"));
    for (k, v) in req.headers.iter().filter(|(k, _)| !http::hop(k)) {
        rb = rb.header(k.as_str(), v.as_str());
    }
    if !req.body.is_empty() {
        rb = rb.body(req.body);
    }
    let resp = match rb.send().await {
        Ok(r) => r,
        Err(e) => return error(502, &format!("Mojang nicht erreichbar: {e}")),
    };
    let status = resp.status().as_u16();
    let headers: Vec<(String, String)> = resp
        .headers()
        .iter()
        .filter(|(k, _)| !http::hop(k.as_str()))
        .filter_map(|(k, v)| Some((k.to_string(), v.to_str().ok()?.to_string())))
        .collect();
    let mut body = match resp.bytes().await {
        Ok(b) => b.to_vec(),
        Err(e) => return error(502, &format!("Antwort unvollständig: {e}")),
    };
    if host == http::DISCOVERY && status == 200 {
        if let Some(b) = http::rewrite_discovery(&body, &proxy.base()) {
            body = b;
        }
    }
    // Falls eine Antwort das echte Token enthält, nie ans Spiel durchreichen
    if let Some((fake, real)) = real_token {
        if let Some(b) = http::replace_all(&body, real.as_bytes(), fake.as_bytes()) {
            body = b;
        }
    }
    http::response(status, &headers, &body)
}
