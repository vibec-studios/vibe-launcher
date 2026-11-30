use crate::error::AppResult;
use crate::state::AppState;
use base64::Engine;
use serde::Serialize;
use std::collections::HashMap;
use std::io::Read;
use std::path::{Path, PathBuf};
use tauri::State;

const TEXTURES: &str = "assets/minecraft/textures/block/";
const MAX_BYTES: u64 = 64 * 1024;
const NAMES: &[&str] = &[
    "snow",
    "grass_block_snow",
    "dirt",
    "stone",
    "mossy_cobblestone",
    "spruce_log",
    "spruce_log_top",
    "spruce_leaves",
    "ice",
    "fern",
];

#[derive(Serialize, Default)]
pub struct LobbyAssets {
    textures: HashMap<String, String>,
}

fn jars(versions: &Path) -> Vec<PathBuf> {
    let Ok(dir) = std::fs::read_dir(versions) else { return Vec::new() };
    let mut found: Vec<(std::time::SystemTime, PathBuf)> = dir
        .flatten()
        .filter_map(|e| {
            let id = e.file_name().to_string_lossy().to_string();
            let jar = e.path().join(format!("{id}.jar"));
            let modified = jar.metadata().ok().filter(|m| m.is_file())?.modified().ok()?;
            Some((modified, jar))
        })
        .collect();
    found.sort_by(|a, b| b.0.cmp(&a.0));
    found.into_iter().map(|(_, p)| p).collect()
}

fn entry<R: Read + std::io::Seek>(zip: &mut zip::ZipArchive<R>, path: &str) -> Option<Vec<u8>> {
    let mut e = zip.by_name(path).ok()?;
    if e.size() > MAX_BYTES {
        return None;
    }
    let mut buf = Vec::with_capacity(e.size() as usize);
    e.read_to_end(&mut buf).ok()?;
    Some(buf)
}

fn read_assets(jar: &Path) -> Option<LobbyAssets> {
    let mut zip = zip::ZipArchive::new(std::fs::File::open(jar).ok()?).ok()?;
    let mut out = LobbyAssets::default();
    for name in NAMES {
        if let Some(png) = entry(&mut zip, &format!("{TEXTURES}{name}.png")) {
            out.textures.insert((*name).into(), format!("data:image/png;base64,{}", base64::engine::general_purpose::STANDARD.encode(&png)));
        }
    }
    out.textures.contains_key("snow").then_some(out)
}

#[tauri::command]
pub async fn lobby_textures(state: State<'_, AppState>) -> AppResult<LobbyAssets> {
    let probe = state.paths.version_jar("probe");
    let versions = probe.parent().and_then(Path::parent).map(Path::to_path_buf);
    tokio::task::spawn_blocking(move || Ok(versions.and_then(|v| jars(&v).iter().find_map(|j| read_assets(j))).unwrap_or_default())).await?
}

