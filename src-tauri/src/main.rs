// Sheaf: the window, and the few things the page inside it can't do on its own —
// open and save files through the system's dialogs, read and write them, and show them in the file manager.
// Everything that touches a PDF happens in the page, on this computer. Nothing is sent anywhere.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, Manager};
#[cfg(target_os = "macos")]
use tauri::Emitter;
use tauri_plugin_dialog::{DialogExt, FilePath};

fn to_strings(files: Option<Vec<FilePath>>) -> Vec<String> {
    files
        .unwrap_or_default()
        .into_iter()
        .filter_map(|f| f.into_path().ok())
        .map(|p| p.to_string_lossy().into_owned())
        .collect()
}

/// Asks for files to open. `kind` is "pdf" or "image".
#[tauri::command]
async fn pick_files(app: AppHandle, kind: String, multiple: bool) -> Vec<String> {
    let mut dialog = app.dialog().file();
    dialog = match kind.as_str() {
        "pdf" => dialog.add_filter("PDF", &["pdf"]),
        "image" => dialog.add_filter("Images", &["png", "jpg", "jpeg"]),
        _ => dialog,
    };
    if multiple {
        to_strings(dialog.blocking_pick_files())
    } else {
        to_strings(dialog.blocking_pick_file().map(|f| vec![f]))
    }
}

/// Asks where to save a PDF, suggesting `name`.
#[tauri::command]
async fn pick_save(app: AppHandle, name: String) -> Option<String> {
    app.dialog()
        .file()
        .add_filter("PDF", &["pdf"])
        .set_file_name(name)
        .blocking_save_file()
        .and_then(|f| f.into_path().ok())
        .map(|p| p.to_string_lossy().into_owned())
}

/// Asks for a folder to save several files into.
#[tauri::command]
async fn pick_folder(app: AppHandle) -> Option<String> {
    app.dialog()
        .file()
        .blocking_pick_folder()
        .and_then(|f| f.into_path().ok())
        .map(|p| p.to_string_lossy().into_owned())
}

/// The bytes of a file, sent to the page as they are.
#[tauri::command]
fn read_file(path: String) -> Result<Response, String> {
    std::fs::read(&path).map(Response::new).map_err(|e| format!("Couldn't open {}: {}", file_name(&path), e))
}

/// Writes the request body to the path in the `x-path` header (percent-encoded, so any name works).
/// With `x-unique: 1`, an existing file is never replaced: "name 2.pdf" is used instead. Returns the path written.
#[tauri::command]
fn write_file(request: Request) -> Result<String, String> {
    let encoded = request
        .headers()
        .get("x-path")
        .and_then(|v| v.to_str().ok())
        .ok_or("No path was given.")?;
    let mut path = PathBuf::from(percent_decode(encoded));
    if request.headers().get("x-unique").is_some() {
        path = unique(path);
    }
    let InvokeBody::Raw(data) = request.body() else {
        return Err("Nothing to save.".into());
    };
    std::fs::write(&path, data).map_err(|e| format!("Couldn't save {}: {}", file_name(&path.to_string_lossy()), e))?;
    Ok(path.to_string_lossy().into_owned())
}

/// Shows a file (selected) or a folder in Finder, File Explorer or the Linux file manager.
#[tauri::command]
fn reveal(path: String) {
    let p = Path::new(&path);
    #[cfg(target_os = "macos")]
    let _ = std::process::Command::new("open").arg("-R").arg(p).spawn();
    #[cfg(target_os = "windows")]
    let _ = std::process::Command::new("explorer").arg(format!("/select,{}", p.display())).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let folder = if p.is_dir() { p } else { p.parent().unwrap_or(p) };
        let _ = std::process::Command::new("xdg-open").arg(folder).spawn();
    }
}

/// Files Sheaf was asked to open before the page was ready (from the command line, a double-click,
/// or "Open With"). Once the page has asked for them, new ones go to it straight away as an "open-files" event.
#[derive(Default)]
struct Opened {
    ready: bool,
    pending: Vec<String>,
}

/// The files to open at launch: those named on the command line and any that arrived since.
/// `--tool <id>` picks the tool to open them in (handy for screenshots).
#[tauri::command]
fn launch_files(state: tauri::State<Mutex<Opened>>) -> (Vec<String>, Option<String>) {
    let mut files = Vec::new();
    let mut tool = None;
    let mut args = std::env::args().skip(1);
    while let Some(a) = args.next() {
        match a.as_str() {
            "--self-test" => { args.next(); }
            "--tool" => tool = args.next(),
            "--theme" => { args.next(); }
            _ if a.starts_with('-') => {} // for example macOS's -psn_… when opened from Finder
            _ if Path::new(&a).is_file() => files.push(a),
            _ => {}
        }
    }
    let mut opened = state.lock().unwrap();
    opened.ready = true;
    files.append(&mut opened.pending);
    (files, tool)
}

/// For automated checks: `--self-test <folder>` makes the page run its own test and quit.
#[tauri::command]
fn self_test_folder() -> Option<String> {
    let args: Vec<String> = std::env::args().collect();
    args.iter().position(|a| a == "--self-test").and_then(|i| args.get(i + 1).cloned())
}

#[tauri::command]
fn quit(app: AppHandle, code: i32) {
    app.exit(code);
}

fn file_name(path: &str) -> String {
    Path::new(path).file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| path.to_string())
}

/// "report.pdf" → "report 2.pdf", "report 3.pdf", … until the name is free.
fn unique(path: PathBuf) -> PathBuf {
    if !path.exists() {
        return path;
    }
    let stem = path.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default();
    let ext = path.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default();
    let dir = path.parent().map(Path::to_path_buf).unwrap_or_default();
    (2..)
        .map(|n| dir.join(format!("{stem} {n}{ext}")))
        .find(|p| !p.exists())
        .unwrap()
}

fn percent_decode(s: &str) -> String {
    fn hex(b: u8) -> Option<u8> {
        match b {
            b'0'..=b'9' => Some(b - b'0'),
            b'a'..=b'f' => Some(b - b'a' + 10),
            b'A'..=b'F' => Some(b - b'A' + 10),
            _ => None,
        }
    }
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let (Some(hi), Some(lo)) = (hex(bytes[i + 1]), hex(bytes[i + 2])) {
                out.push(hi * 16 + lo);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn main() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(Mutex::new(Opened::default()))
        .setup(|app| {
            // `--theme light` or `--theme dark` overrides the system's appearance, for screenshots of both.
            let args: Vec<String> = std::env::args().collect();
            if let Some(i) = args.iter().position(|a| a == "--theme") {
                let theme = match args.get(i + 1).map(String::as_str) {
                    Some("light") => Some(tauri::Theme::Light),
                    Some("dark") => Some(tauri::Theme::Dark),
                    _ => None,
                };
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.set_theme(theme);
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            pick_files,
            pick_save,
            pick_folder,
            read_file,
            write_file,
            reveal,
            launch_files,
            self_test_folder,
            quit
        ])
        .build(tauri::generate_context!())
        .expect("Sheaf couldn't start");

    app.run(|_app, _event| {
        // macOS hands files from Finder ("Open With", or dropping them on the Dock icon) over as an event.
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Opened { urls } = _event {
            let paths: Vec<String> = urls
                .iter()
                .filter_map(|u| u.to_file_path().ok())
                .map(|p| p.to_string_lossy().into_owned())
                .collect();
            let state = _app.state::<Mutex<Opened>>();
            let mut opened = state.lock().unwrap();
            if opened.ready {
                let _ = _app.emit("open-files", paths);
            } else {
                opened.pending.extend(paths);
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decodes_names_with_accents_and_spaces() {
        assert_eq!(percent_decode("Lebenslauf%20M%C3%BCller.pdf"), "Lebenslauf Müller.pdf");
        assert_eq!(percent_decode("plain.pdf"), "plain.pdf");
        assert_eq!(percent_decode("100%"), "100%");
    }

    #[test]
    fn finds_a_free_name() {
        let dir = std::env::temp_dir().join(format!("sheaf-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let first = dir.join("report.pdf");
        std::fs::write(&first, b"x").unwrap();
        assert_eq!(unique(first.clone()), dir.join("report 2.pdf"));
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
