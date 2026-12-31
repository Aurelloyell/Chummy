#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::collections::HashMap;
use std::fs::{self, OpenOptions};
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::str::FromStr;
use std::sync::Mutex;
use std::time::Duration;

use serde_json::{json, Value};
use tauri::menu::{MenuBuilder, MenuItemBuilder};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

const DEFAULT_CHAT_FEED_SHORTCUT: &str = "Ctrl+Alt+N";
const DEFAULT_CHAT_FEED_LOCK_SHORTCUT: &str = "Ctrl+Alt+Shift+L";
const DEFAULT_CHAT_FEED_OPACITY_SHORTCUT: &str = "Ctrl+Alt+O";
const DEFAULT_CHAT_FEED_GHOST_SHORTCUT: &str = "Ctrl+Alt+G";
const DEFAULT_PIN_FIND_SHORTCUT: &str = "Ctrl+Alt+P";

struct ServerRuntime {
    root: PathBuf,
    port: u16,
    mode: String,
    node_bin: String,
    data_dir: PathBuf,
    child: Option<Child>,
    last_error: Option<String>,
}

struct PinLockState {
    locked: Mutex<bool>,
}

struct FeedLockState {
    locked: Mutex<HashMap<String, bool>>,
}

#[derive(Clone)]
struct FeedSettingsSnapshot {
    width: f64,
    height: f64,
    shortcut: String,
    always_on_top: bool,
    locked: bool,
    lock_shortcut: String,
    opacity_shortcut: String,
    ghost_shortcut: String,
}

impl Default for FeedSettingsSnapshot {
    fn default() -> Self {
        Self {
            width: 360.0,
            height: 480.0,
            shortcut: DEFAULT_CHAT_FEED_SHORTCUT.to_string(),
            always_on_top: true,
            locked: false,
            lock_shortcut: DEFAULT_CHAT_FEED_LOCK_SHORTCUT.to_string(),
            opacity_shortcut: DEFAULT_CHAT_FEED_OPACITY_SHORTCUT.to_string(),
            ghost_shortcut: DEFAULT_CHAT_FEED_GHOST_SHORTCUT.to_string(),
        }
    }
}

#[derive(Clone, Copy, Default)]
struct PinShortcutActions {
    toggle: bool,
    lock: bool,
    find_pin: bool,
    find_feed: bool,
    feed_lock: bool,
    feed_opacity: bool,
    feed_ghost: bool,
}

fn apply_pin_lock_state(window: &WebviewWindow, locked: bool) {
    let _ = window.set_resizable(!locked);
    let _ = window.set_ignore_cursor_events(locked);
}

fn apply_feed_lock_state(window: &WebviewWindow, locked: bool) {
    let _ = window.set_resizable(!locked);
    let _ = window.set_ignore_cursor_events(locked);
}

fn is_feed_window_label(label: &str) -> bool {
    label == "feed" || label.starts_with("feed-")
}

fn feed_profile_slug(profile_id: Option<&str>) -> Option<String> {
    let id = profile_id.map(str::trim).unwrap_or("");
    if id.is_empty() {
        return None;
    }
    let safe: String = id
        .chars()
        .filter(|ch| ch.is_ascii_alphanumeric() || *ch == '-' || *ch == '_')
        .take(48)
        .collect();
    if safe.is_empty() {
        None
    } else {
        Some(safe)
    }
}

fn feed_window_label(profile_id: Option<&str>) -> String {
    match feed_profile_slug(profile_id) {
        Some(id) => format!("feed-{id}"),
        None => "feed".to_string(),
    }
}

fn feed_window_locked(app: &AppHandle, label: &str) -> bool {
    app.state::<FeedLockState>()
        .locked
        .lock()
        .ok()
        .and_then(|map| map.get(label).copied())
        .unwrap_or(false)
}

fn set_feed_window_locked(app: &AppHandle, label: &str, locked: bool) {
    if let Ok(mut map) = app.state::<FeedLockState>().locked.lock() {
        map.insert(label.to_string(), locked);
    }
}

fn arg_value(args: &[String], flag: &str) -> Option<String> {
    args.iter()
        .position(|arg| arg == flag)
        .and_then(|index| args.get(index + 1))
        .cloned()
}

fn has_flag(args: &[String], flag: &str) -> bool {
    args.iter().any(|arg| arg == flag)
}

fn server_entry(root: &Path) -> PathBuf {
    root.join("dist")
        .join("server")
        .join("server")
        .join("index.js")
}

fn http_get_body(port: u16, path: &str) -> Option<String> {
    let address = SocketAddr::from(([127, 0, 0, 1], port));
    let mut stream = TcpStream::connect_timeout(&address, Duration::from_millis(400)).ok()?;
    stream.set_read_timeout(Some(Duration::from_millis(1200))).ok()?;
    stream.set_write_timeout(Some(Duration::from_millis(600))).ok()?;
    write!(
        stream,
        "GET {} HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nConnection: close\r\nAccept: application/json\r\n\r\n",
        path, port
    )
    .ok()?;
    let mut response = String::new();
    stream.read_to_string(&mut response).ok()?;
    let (head, body) = response.split_once("\r\n\r\n")?;
    if !head.starts_with("HTTP/1.1 200") && !head.starts_with("HTTP/1.0 200") {
        return None;
    }
    Some(body.to_string())
}

fn http_get_json(port: u16, path: &str) -> Option<Value> {
    let body = http_get_body(port, path)?;
    serde_json::from_str(&body).ok()
}

fn http_patch_json(port: u16, path: &str, payload: &Value) -> Option<Value> {
    let body = serde_json::to_string(payload).ok()?;
    let address = SocketAddr::from(([127, 0, 0, 1], port));
    let mut stream = TcpStream::connect_timeout(&address, Duration::from_millis(400)).ok()?;
    stream.set_read_timeout(Some(Duration::from_millis(1500))).ok()?;
    stream.set_write_timeout(Some(Duration::from_millis(600))).ok()?;
    write!(
        stream,
        "PATCH {} HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nConnection: close\r\nAccept: application/json\r\nContent-Type: application/json\r\nContent-Length: {}\r\n\r\n{}",
        path,
        port,
        body.len(),
        body
    )
    .ok()?;
    let mut response = String::new();
    stream.read_to_string(&mut response).ok()?;
    let (head, response_body) = response.split_once("\r\n\r\n")?;
    if !head.starts_with("HTTP/1.1 200") && !head.starts_with("HTTP/1.0 200") {
        return None;
    }
    serde_json::from_str(response_body).ok()
}

fn server_healthy(port: u16) -> bool {
    http_get_json(port, "/api/health")
        .and_then(|value| value.get("ok").and_then(|ok| ok.as_bool()))
        .unwrap_or(false)
}

fn local_ipv4() -> Option<String> {
    let socket = std::net::UdpSocket::bind("0.0.0.0:0").ok()?;
    socket.connect("8.8.8.8:80").ok()?;
    match socket.local_addr().ok()?.ip() {
        std::net::IpAddr::V4(ip) => Some(ip.to_string()),
        _ => None,
    }
}

fn open_url(url: &str) {
    #[cfg(target_os = "windows")]
    {
        let _ = Command::new("cmd.exe")
            .args(["/C", "start", "", url])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn();
    }
    #[cfg(target_os = "macos")]
    {
        let _ = Command::new("open").arg(url).spawn();
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let _ = Command::new("xdg-open").arg(url).spawn();
    }
}

fn stop_server_child(runtime: &mut ServerRuntime) {
    if let Some(mut child) = runtime.child.take() {
        let _ = child.kill();
        let _ = child.wait();
    }
}

fn start_server_inner(runtime: &mut ServerRuntime) -> Result<(), String> {
    if server_healthy(runtime.port) {
        return Ok(());
    }
    if let Some(child) = runtime.child.as_mut() {
        if matches!(child.try_wait(), Ok(None)) {
            return Ok(());
        }
        runtime.child = None;
    }
    let entry = server_entry(&runtime.root);
    if !entry.exists() {
        return Err(format!(
            "Server build not found at {}. Run `npm run build` from the Chummy folder.",
            entry.display()
        ));
    }

    let log_dir = runtime.data_dir.join("logs");
    let _ = fs::create_dir_all(&log_dir);
    let log_path = log_dir.join("server.log");
    let log_file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(&log_path)
        .ok();
    let stderr_file = log_file.as_ref().and_then(|file| file.try_clone().ok());

    let host = if runtime.mode == "lan" { "0.0.0.0" } else { "127.0.0.1" };
    let mut command = Command::new(&runtime.node_bin);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000);
    }
    command
        .arg(&entry)
        .current_dir(&runtime.root)
        .env("HOST", host)
        .env("PORT", runtime.port.to_string())
        .stdin(Stdio::null())
        .stdout(log_file.map(Stdio::from).unwrap_or_else(Stdio::null))
        .stderr(stderr_file.map(Stdio::from).unwrap_or_else(Stdio::null));

    match command.spawn() {
        Ok(child) => {
            runtime.child = Some(child);
            runtime.last_error = None;
            Ok(())
        }
        Err(error) => Err(format!(
            "Could not start Node server using '{}': {}. Install Node.js or start the server with the bat launcher.",
            runtime.node_bin, error
        )),
    }
}

fn pinned_settings_from_state(port: u16) -> (f64, f64, String, bool, String, String) {
    let mut width = 420.0;
    let mut height = 520.0;
    let mut shortcut = "Ctrl+Alt+M".to_string();
    let mut locked = false;
    let mut lock_shortcut = "Ctrl+Alt+L".to_string();
    let mut find_shortcut = DEFAULT_PIN_FIND_SHORTCUT.to_string();
    let mut find_uses_feed_shortcut = false;
    let mut raw_find_shortcut: Option<String> = None;
    let mut feed_shortcut = DEFAULT_CHAT_FEED_SHORTCUT.to_string();
    if let Some(state) = http_get_json(port, "/api/state") {
        if let Some(feed) = state.pointer("/settings/chatFeedPopup") {
            if let Some(value) = feed.get("shortcut").and_then(|value| value.as_str()) {
                if !value.trim().is_empty() {
                    feed_shortcut = value.to_string();
                }
            }
        }
        if let Some(pin) = state.pointer("/settings/pinnedChat") {
            if let Some(value) = pin.get("width").and_then(|value| value.as_f64()) {
                width = value;
            }
            if let Some(value) = pin.get("height").and_then(|value| value.as_f64()) {
                height = value;
            }
            if let Some(value) = pin.get("shortcut").and_then(|value| value.as_str()) {
                if !value.trim().is_empty() {
                    shortcut = value.to_string();
                }
            }
            if let Some(value) = pin.get("locked").and_then(|value| value.as_bool()) {
                locked = value;
            }
            if let Some(value) = pin.get("lockShortcut").and_then(|value| value.as_str()) {
                if !value.trim().is_empty() {
                    lock_shortcut = value.to_string();
                }
            }
            if let Some(value) = pin.get("findUsesFeedShortcut").and_then(|value| value.as_bool())
            {
                find_uses_feed_shortcut = value;
            }
            if let Some(value) = pin.get("findShortcut").and_then(|value| value.as_str()) {
                if !value.trim().is_empty() {
                    raw_find_shortcut = Some(value.to_string());
                }
            }
        }
    }
    if find_uses_feed_shortcut {
        find_shortcut = feed_shortcut;
    } else if let Some(value) = raw_find_shortcut {
        find_shortcut = value;
    }
    (
        width,
        height,
        shortcut,
        locked,
        lock_shortcut,
        find_shortcut,
    )
}

fn feed_settings_snapshot(
    port: u16,
    profile_id: Option<&str>,
) -> Result<FeedSettingsSnapshot, String> {
    let mut snapshot = FeedSettingsSnapshot::default();
    let state = http_get_json(port, "/api/state");
    let feed_value = if let Some(id) = profile_id.map(str::trim).filter(|id| !id.is_empty()) {
        let found = state.as_ref().and_then(|value| {
            value
                .pointer("/settings/chatFeedProfiles")
                .and_then(|profiles| profiles.as_array())
                .and_then(|profiles| {
                    profiles.iter().find(|profile| {
                        profile.get("id").and_then(|value| value.as_str()) == Some(id)
                    })
                })
                .and_then(|profile| profile.get("settings"))
                .cloned()
        });
        match found {
            Some(settings) => Some(settings),
            None => return Err("Feed profile not found.".to_string()),
        }
    } else {
        state
            .as_ref()
            .and_then(|value| value.pointer("/settings/chatFeedPopup"))
            .cloned()
    };
    if let Some(feed) = feed_value {
        if let Some(value) = feed.get("width").and_then(|value| value.as_f64()) {
            snapshot.width = value;
        }
        if let Some(value) = feed.get("height").and_then(|value| value.as_f64()) {
            snapshot.height = value;
        }
        if let Some(value) = feed.get("shortcut").and_then(|value| value.as_str()) {
            if !value.trim().is_empty() {
                snapshot.shortcut = value.to_string();
            }
        }
        if let Some(value) = feed.get("alwaysOnTop").and_then(|value| value.as_bool()) {
            snapshot.always_on_top = value;
        }
        if let Some(value) = feed.get("locked").and_then(|value| value.as_bool()) {
            snapshot.locked = value;
        }
        if let Some(value) = feed.get("lockShortcut").and_then(|value| value.as_str()) {
            if !value.trim().is_empty() {
                snapshot.lock_shortcut = value.to_string();
            }
        }
        if let Some(value) = feed.get("opacityShortcut").and_then(|value| value.as_str()) {
            if !value.trim().is_empty() {
                snapshot.opacity_shortcut = value.to_string();
            }
        }
        if let Some(value) = feed.get("ghostShortcut").and_then(|value| value.as_str()) {
            if !value.trim().is_empty() {
                snapshot.ghost_shortcut = value.to_string();
            }
        }
    }
    Ok(snapshot)
}

fn toggle_pin_lock_global(app: &AppHandle) {
    let app = app.clone();
    std::thread::spawn(move || {
        let port = {
            let state = app.state::<Mutex<ServerRuntime>>();
            let runtime = match state.lock() {
                Ok(runtime) => runtime,
                Err(_) => return,
            };
            runtime.port
        };
        let lock_state = app.state::<PinLockState>();
        let current = http_get_json(port, "/api/state")
            .and_then(|state| {
                state
                    .pointer("/settings/pinnedChat/locked")
                    .and_then(|value| value.as_bool())
            })
            .unwrap_or_else(|| {
                lock_state
                    .locked
                    .lock()
                    .map(|locked| *locked)
                    .unwrap_or(false)
            });
        let next = !current;
        if http_patch_json(
            port,
            "/api/settings",
            &json!({ "pinnedChat": { "locked": next } }),
        )
        .is_some()
        {
            if let Ok(mut locked) = lock_state.locked.lock() {
                *locked = next;
            }
            if let Some(window) = app.get_webview_window("pin") {
                apply_pin_lock_state(&window, next);
            }
        }
    });
}

fn toggle_feed_lock_global(app: &AppHandle) {
    let app = app.clone();
    std::thread::spawn(move || {
        let port = {
            let state = app.state::<Mutex<ServerRuntime>>();
            let runtime = match state.lock() {
                Ok(runtime) => runtime,
                Err(_) => return,
            };
            runtime.port
        };
        let state = http_get_json(port, "/api/state");
        let feed_windows: Vec<(String, WebviewWindow)> = app
            .webview_windows()
            .into_iter()
            .filter(|(label, _)| is_feed_window_label(label))
            .collect();
        if feed_windows.is_empty() {
            let current = state
                .as_ref()
                .and_then(|state| {
                    state
                        .pointer("/settings/chatFeedPopup/locked")
                        .and_then(|value| value.as_bool())
                })
                .unwrap_or_else(|| feed_window_locked(&app, "feed"));
            let next = !current;
            if http_patch_json(
                port,
                "/api/settings",
                &json!({ "chatFeedPopup": { "locked": next } }),
            )
            .is_some()
            {
                set_feed_window_locked(&app, "feed", next);
            }
            return;
        }
        for (label, window) in feed_windows {
            if label == "feed" {
                let current = state
                    .as_ref()
                    .and_then(|state| {
                        state
                            .pointer("/settings/chatFeedPopup/locked")
                            .and_then(|value| value.as_bool())
                    })
                    .unwrap_or_else(|| feed_window_locked(&app, &label));
                let next = !current;
                if http_patch_json(
                    port,
                    "/api/settings",
                    &json!({ "chatFeedPopup": { "locked": next } }),
                )
                .is_some()
                {
                    set_feed_window_locked(&app, &label, next);
                    apply_feed_lock_state(&window, next);
                }
                continue;
            }
            let slug = label.strip_prefix("feed-").unwrap_or("");
            let profile = state
                .as_ref()
                .and_then(|state| state.pointer("/settings/chatFeedProfiles"))
                .and_then(|profiles| profiles.as_array())
                .and_then(|profiles| {
                    profiles.iter().find(|profile| {
                        profile
                            .get("id")
                            .and_then(|value| value.as_str())
                            .and_then(|id| feed_profile_slug(Some(id)))
                            .as_deref()
                            == Some(slug)
                    })
                });
            let Some(profile) = profile else {
                let next = !feed_window_locked(&app, &label);
                set_feed_window_locked(&app, &label, next);
                apply_feed_lock_state(&window, next);
                continue;
            };
            let Some(profile_id) = profile.get("id").and_then(|value| value.as_str()) else {
                continue;
            };
            let current = profile
                .pointer("/settings/locked")
                .and_then(|value| value.as_bool())
                .unwrap_or_else(|| feed_window_locked(&app, &label));
            let next = !current;
            if http_patch_json(
                port,
                &format!("/api/feed-profiles/{profile_id}"),
                &json!({ "settings": { "locked": next } }),
            )
            .is_some()
            {
                set_feed_window_locked(&app, &label, next);
                apply_feed_lock_state(&window, next);
            }
        }
    });
}

fn cycle_feed_opacity_global(app: &AppHandle) {
    let windows = app.webview_windows();
    for (label, window) in windows {
        if is_feed_window_label(&label) {
            let _ = window.eval(
                "window.chummyFeedCycleOpacity && window.chummyFeedCycleOpacity();",
            );
        }
    }
}

fn toggle_feed_ghost_global(app: &AppHandle) {
    let windows = app.webview_windows();
    for (label, window) in windows {
        if is_feed_window_label(&label) {
            let _ = window.eval(
                "window.chummyFeedToggleGhost && window.chummyFeedToggleGhost();",
            );
        }
    }
}

fn register_pin_shortcuts(
    app: &AppHandle,
    toggle_shortcut: &str,
    lock_shortcut: &str,
    find_shortcut: &str,
    feed_shortcut: &str,
    feed_lock_shortcut: &str,
    feed_opacity_shortcut: &str,
    feed_ghost_shortcut: &str,
) -> bool {
    let _ = app.global_shortcut().unregister_all();
    let mut entries: Vec<(Shortcut, PinShortcutActions)> = Vec::new();
    let mut add = |value: &str, apply: fn(&mut PinShortcutActions)| {
        let trimmed = value.trim();
        if trimmed.is_empty() {
            return;
        }
        let Ok(parsed) = Shortcut::from_str(trimmed) else {
            return;
        };
        if let Some(entry) = entries.iter_mut().find(|entry| entry.0 == parsed) {
            apply(&mut entry.1);
            return;
        }
        let mut actions = PinShortcutActions::default();
        apply(&mut actions);
        entries.push((parsed, actions));
    };
    add(toggle_shortcut, |actions| actions.toggle = true);
    add(lock_shortcut, |actions| actions.lock = true);
    add(find_shortcut, |actions| actions.find_pin = true);
    add(feed_shortcut, |actions| actions.find_feed = true);
    add(feed_lock_shortcut, |actions| actions.feed_lock = true);
    add(feed_opacity_shortcut, |actions| actions.feed_opacity = true);
    add(feed_ghost_shortcut, |actions| actions.feed_ghost = true);

    let mut registered_toggle = false;
    for (shortcut, actions) in entries {
        let registered = app
            .global_shortcut()
            .on_shortcut(shortcut, move |app, _shortcut, event| {
                if event.state() != ShortcutState::Pressed {
                    return;
                }
                if actions.toggle {
                    toggle_pinned_visibility(app);
                }
                if actions.lock {
                    toggle_pin_lock_global(app);
                }
                if actions.find_pin {
                    summon_pin_window(app);
                }
                if actions.find_feed {
                    summon_chat_feed_window(app);
                }
                if actions.feed_lock {
                    toggle_feed_lock_global(app);
                }
                if actions.feed_opacity {
                    cycle_feed_opacity_global(app);
                }
                if actions.feed_ghost {
                    toggle_feed_ghost_global(app);
                }
            })
            .is_ok();
        if registered && actions.toggle {
            registered_toggle = true;
        }
    }
    registered_toggle
}

fn reveal_feed_window(app: &AppHandle, window: &WebviewWindow) {
    let locked = feed_window_locked(app, window.label());
    apply_feed_lock_state(window, locked);
    let _ = window.show();
    let _ = window.unminimize();
    let _ = window.set_focus();
    let _ = window.eval("window.chummyFeedReveal && window.chummyFeedReveal();");
    apply_feed_lock_state(window, locked);
}

fn reveal_pin_window(app: &AppHandle, window: &WebviewWindow) {
    let locked = app
        .state::<PinLockState>()
        .locked
        .lock()
        .map(|value| *value)
        .unwrap_or(false);
    apply_pin_lock_state(window, locked);
    let _ = window.show();
    let _ = window.unminimize();
    let _ = window.set_focus();
    let _ = window.eval("window.chummyPinReveal && window.chummyPinReveal();");
    apply_pin_lock_state(window, locked);
}

fn summon_pin_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("pin") {
        reveal_pin_window(app, &window);
        return;
    }
    let app_handle = app.clone();
    std::thread::spawn(move || {
        let (port, data_dir) = {
            let state = app_handle.state::<Mutex<ServerRuntime>>();
            let runtime = match state.lock() {
                Ok(runtime) => runtime,
                Err(_) => return,
            };
            (runtime.port, runtime.data_dir.clone())
        };
        if !server_healthy(port) {
            return;
        }
        let handle = app_handle.clone();
        let _ = app_handle.run_on_main_thread(move || {
            let _ = ensure_pin_window(&handle, port, &data_dir, true);
        });
    });
}

fn summon_chat_feed_window(app: &AppHandle) {
    summon_chat_feed_profile_window(app, None);
}

fn summon_chat_feed_profile_window(app: &AppHandle, profile_id: Option<String>) {
    let label = feed_window_label(profile_id.as_deref());
    if let Some(window) = app.get_webview_window(&label) {
        reveal_feed_window(app, &window);
        return;
    }
    let app_handle = app.clone();
    std::thread::spawn(move || {
        let (port, data_dir) = {
            let state = app_handle.state::<Mutex<ServerRuntime>>();
            let runtime = match state.lock() {
                Ok(runtime) => runtime,
                Err(_) => return,
            };
            (runtime.port, runtime.data_dir.clone())
        };
        if !server_healthy(port) {
            return;
        }
        let handle = app_handle.clone();
        let requested = profile_id.clone();
        let _ = app_handle.run_on_main_thread(move || {
            let _ = ensure_feed_window(&handle, port, &data_dir, true, requested.as_deref());
        });
    });
}

fn ensure_feed_window(
    app: &AppHandle,
    port: u16,
    data_dir: &Path,
    reveal: bool,
    profile_id: Option<&str>,
) -> Result<(), String> {
    let profile_slug = match profile_id.map(str::trim).filter(|id| !id.is_empty()) {
        Some(raw) => Some(
            feed_profile_slug(Some(raw)).ok_or_else(|| "Invalid feed profile id.".to_string())?,
        ),
        None => None,
    };
    let label = match &profile_slug {
        Some(id) => format!("feed-{id}"),
        None => "feed".to_string(),
    };
    if let Some(window) = app.get_webview_window(&label) {
        if reveal {
            reveal_feed_window(app, &window);
        } else {
            let locked = feed_window_locked(app, &label);
            apply_feed_lock_state(&window, locked);
            let _ = window.show();
            let _ = window.unminimize();
            let _ = window.set_focus();
            apply_feed_lock_state(&window, locked);
        }
        return Ok(());
    }
    let feed_defaults = feed_settings_snapshot(port, None)?;
    let snapshot = match &profile_slug {
        Some(id) => feed_settings_snapshot(port, Some(id))?,
        None => feed_defaults.clone(),
    };
    let (_, _, pin_shortcut, _, pin_lock_shortcut, pin_find_shortcut) =
        pinned_settings_from_state(port);
    register_pin_shortcuts(
        app,
        &pin_shortcut,
        &pin_lock_shortcut,
        &pin_find_shortcut,
        &feed_defaults.shortcut,
        &feed_defaults.lock_shortcut,
        &feed_defaults.opacity_shortcut,
        &feed_defaults.ghost_shortcut,
    );
    set_feed_window_locked(app, &label, snapshot.locked);
    let feed_data = match &profile_slug {
        Some(id) => data_dir.join(format!("feed-webview-{id}")),
        None => data_dir.join("feed-webview"),
    };
    let _ = fs::create_dir_all(&feed_data);
    let profile_query = profile_slug
        .as_ref()
        .map(|id| format!("&profile={id}"))
        .unwrap_or_default();
    let reveal_query = if reveal { "&reveal=1" } else { "" };
    let url = format!(
        "http://127.0.0.1:{}/feed?shell=tauri{}{}",
        port, profile_query, reveal_query
    );
    let target = url
        .parse()
        .map_err(|error| format!("Invalid chat feed URL: {error}"))?;
    let window = WebviewWindowBuilder::new(app, label.clone(), WebviewUrl::External(target))
        .title("Chummy Chat Feed")
        .data_directory(feed_data)
        .inner_size(snapshot.width, snapshot.height)
        .min_inner_size(260.0, 240.0)
        .decorations(false)
        .transparent(true)
        .always_on_top(snapshot.always_on_top)
        .resizable(!snapshot.locked)
        .shadow(false)
        .visible(true)
        .build()
        .map_err(|error| format!("Could not open chat feed monitor: {error}"))?;
    let _ = window.set_always_on_top(snapshot.always_on_top);
    apply_feed_lock_state(&window, snapshot.locked);
    if reveal {
        reveal_feed_window(app, &window);
    } else {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
    Ok(())
}

fn open_chat_feed_window(
    app: &AppHandle,
    reveal: bool,
    profile_id: Option<&str>,
) -> Result<(), String> {
    let state = app.state::<Mutex<ServerRuntime>>();
    let (port, data_dir) = {
        let runtime = state
            .lock()
            .map_err(|_| "Chummy state is unavailable.".to_string())?;
        (runtime.port, runtime.data_dir.clone())
    };
    if !server_healthy(port) {
        return Err("Chummy server is not running yet.".to_string());
    }
    ensure_feed_window(app, port, &data_dir, reveal, profile_id)
}

fn toggle_pinned_visibility(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("pin") {
        let visible = window.is_visible().unwrap_or(true);
        if visible {
            let _ = window.hide();
        } else {
            let locked = app
                .state::<PinLockState>()
                .locked
                .lock()
                .map(|value| *value)
                .unwrap_or(false);
            apply_pin_lock_state(&window, locked);
            let _ = window.show();
            let _ = window.unminimize();
            let _ = window.set_focus();
        }
    } else if server_healthy(app.state::<Mutex<ServerRuntime>>().lock().unwrap().port) {
        let state = app.state::<Mutex<ServerRuntime>>();
        let (port, data_dir) = {
            let runtime = state.lock().unwrap();
            (runtime.port, runtime.data_dir.clone())
        };
        let _ = ensure_pin_window(app, port, &data_dir, false);
    }
}

fn ensure_pin_window(
    app: &AppHandle,
    port: u16,
    data_dir: &Path,
    reveal: bool,
) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("pin") {
        if reveal {
            reveal_pin_window(app, &window);
        } else {
            let locked = app
                .state::<PinLockState>()
                .locked
                .lock()
                .map(|value| *value)
                .unwrap_or(false);
            apply_pin_lock_state(&window, locked);
            let _ = window.show();
            let _ = window.unminimize();
            let _ = window.set_focus();
        }
        return Ok(());
    }
    let (width, height, shortcut, locked, lock_shortcut, find_shortcut) =
        pinned_settings_from_state(port);
    let feed_defaults = feed_settings_snapshot(port, None)?;
    register_pin_shortcuts(
        app,
        &shortcut,
        &lock_shortcut,
        &find_shortcut,
        &feed_defaults.shortcut,
        &feed_defaults.lock_shortcut,
        &feed_defaults.opacity_shortcut,
        &feed_defaults.ghost_shortcut,
    );
    if let Ok(mut current) = app.state::<PinLockState>().locked.lock() {
        *current = locked;
    }
    let pin_data = data_dir.join("pin-webview");
    let _ = fs::create_dir_all(&pin_data);
    let url = if reveal {
        format!("http://127.0.0.1:{}/pin?shell=tauri&reveal=1", port)
    } else {
        format!("http://127.0.0.1:{}/pin?shell=tauri", port)
    };
    let target = url
        .parse()
        .map_err(|error| format!("Invalid pin URL: {error}"))?;
    let window = WebviewWindowBuilder::new(app, "pin", WebviewUrl::External(target))
        .title("Chummy Pin")
        .data_directory(pin_data)
        .inner_size(width, height)
        .min_inner_size(240.0, 240.0)
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .resizable(!locked)
        .shadow(false)
        .visible(true)
        .build()
        .map_err(|error| format!("Could not open pinned chat: {error}"))?;
    let _ = window.set_always_on_top(true);
    apply_pin_lock_state(&window, locked);
    if reveal {
        reveal_pin_window(app, &window);
    }
    Ok(())
}

fn open_pin_window(app: &AppHandle, reveal: bool) -> Result<(), String> {
    let state = app.state::<Mutex<ServerRuntime>>();
    let (port, data_dir) = {
        let runtime = state
            .lock()
            .map_err(|_| "Chummy state is unavailable.".to_string())?;
        (runtime.port, runtime.data_dir.clone())
    };
    if !server_healthy(port) {
        return Err("Chummy server is not running yet.".to_string());
    }
    ensure_pin_window(app, port, &data_dir, reveal)
}

fn build_status(runtime: &mut ServerRuntime) -> Value {
    let mut process_exit: Option<String> = None;
    let mut child_alive = false;
    if let Some(child) = runtime.child.as_mut() {
        match child.try_wait() {
            Ok(Some(status)) => {
                process_exit = Some(format!("Server process exited: {status}"));
            }
            Ok(None) => child_alive = true,
            Err(error) => {
                process_exit = Some(format!("Server process status failed: {error}"));
            }
        }
    }
    if runtime.child.is_some() && !child_alive && process_exit.is_some() {
        runtime.child = None;
        if runtime.last_error.is_none() {
            runtime.last_error = process_exit;
        }
    }

    let port = runtime.port;
    let health = http_get_json(port, "/api/health");
    let running = health
        .as_ref()
        .and_then(|value| value.get("ok").and_then(|ok| ok.as_bool()))
        .unwrap_or(false);
    let state_json = if running {
        http_get_json(port, "/api/state")
    } else {
        None
    };
    let channels = state_json
        .as_ref()
        .and_then(|state| state.get("channels"))
        .and_then(|channels| channels.as_array());
    let channel_count = channels
        .map(|channels| channels.len())
        .unwrap_or_else(|| {
            health
                .as_ref()
                .and_then(|value| value.get("channels").and_then(|count| count.as_u64()))
                .unwrap_or(0) as usize
        });
    let live_count = channels
        .map(|channels| {
            channels
                .iter()
                .filter(|channel| {
                    channel.get("enabled").and_then(|v| v.as_bool()).unwrap_or(false)
                        && channel
                            .pointer("/liveState/isLive")
                            .and_then(|v| v.as_bool())
                            .unwrap_or(false)
                })
                .count()
        })
        .unwrap_or(0);
    let pinned = state_json
        .as_ref()
        .and_then(|state| state.pointer("/settings/pinnedChat"))
        .cloned()
        .unwrap_or(Value::Null);
    let chat_feed = state_json
        .as_ref()
        .and_then(|state| state.pointer("/settings/chatFeedPopup"))
        .cloned()
        .unwrap_or(Value::Null);
    let feed_profiles: Vec<Value> = state_json
        .as_ref()
        .and_then(|state| state.pointer("/settings/chatFeedProfiles"))
        .and_then(|profiles| profiles.as_array())
        .map(|profiles| {
            profiles
                .iter()
                .filter_map(|profile| {
                    let id = profile.get("id").and_then(|value| value.as_str())?;
                    let name = profile
                        .get("name")
                        .and_then(|value| value.as_str())
                        .unwrap_or(id);
                    Some(json!({ "id": id, "name": name }))
                })
                .collect()
        })
        .unwrap_or_default();
    let resolved_find_shortcut = {
        let linked = pinned
            .get("findUsesFeedShortcut")
            .and_then(|value| value.as_bool())
            .unwrap_or(false);
        if linked {
            chat_feed
                .get("shortcut")
                .and_then(|value| value.as_str())
                .unwrap_or(DEFAULT_CHAT_FEED_SHORTCUT)
                .to_string()
        } else {
            pinned
                .get("findShortcut")
                .and_then(|value| value.as_str())
                .unwrap_or(DEFAULT_PIN_FIND_SHORTCUT)
                .to_string()
        }
    };
    let can_start = server_entry(&runtime.root).exists();
    let lan_url = if runtime.mode == "lan" {
        local_ipv4().map(|ip| format!("http://{}:{}", ip, port))
    } else {
        None
    };

    json!({
        "running": running,
        "managed": runtime.child.is_some(),
        "canStart": can_start,
        "port": port,
        "mode": runtime.mode,
        "root": runtime.root.to_string_lossy(),
        "channels": channel_count,
        "live": live_count,
        "pinned": pinned,
        "chatFeed": chat_feed,
        "feedProfiles": feed_profiles,
        "lastError": runtime.last_error,
        "shortcut": pinned.get("shortcut").and_then(|value| value.as_str()),
        "findShortcut": resolved_find_shortcut,
        "lanUrl": lan_url
    })
}

#[tauri::command]
fn controller_status(state: State<'_, Mutex<ServerRuntime>>) -> Value {
    let mut runtime = state.lock().unwrap();
    build_status(&mut runtime)
}

#[tauri::command]
fn start_server(state: State<'_, Mutex<ServerRuntime>>) -> Value {
    let mut runtime = state.lock().unwrap();
    runtime.last_error = None;
    if let Err(error) = start_server_inner(&mut runtime) {
        runtime.last_error = Some(error);
    }
    build_status(&mut runtime)
}

#[tauri::command]
fn stop_server(state: State<'_, Mutex<ServerRuntime>>) -> Value {
    let mut runtime = state.lock().unwrap();
    stop_server_child(&mut runtime);
    runtime.last_error = None;
    build_status(&mut runtime)
}

#[tauri::command]
fn restart_server(state: State<'_, Mutex<ServerRuntime>>) -> Value {
    let mut runtime = state.lock().unwrap();
    stop_server_child(&mut runtime);
    std::thread::sleep(Duration::from_millis(180));
    runtime.last_error = None;
    if let Err(error) = start_server_inner(&mut runtime) {
        runtime.last_error = Some(error);
    }
    build_status(&mut runtime)
}

#[tauri::command]
fn open_dashboard(state: State<'_, Mutex<ServerRuntime>>) {
    let port = state.lock().unwrap().port;
    open_url(&format!("http://127.0.0.1:{}", port));
}

#[tauri::command]
async fn open_pinned(app: AppHandle) -> Result<(), String> {
    open_pin_window(&app, false)
}

#[tauri::command]
async fn summon_pin(app: AppHandle) -> Result<(), String> {
    open_pin_window(&app, true)
}

#[tauri::command]
async fn find_pinned(app: AppHandle) -> Result<(), String> {
    open_pin_window(&app, true)
}

#[tauri::command]
async fn open_chat_feed(app: AppHandle) -> Result<(), String> {
    open_chat_feed_window(&app, false, None)
}

#[tauri::command]
async fn summon_chat_feed(app: AppHandle) -> Result<(), String> {
    open_chat_feed_window(&app, true, None)
}

#[tauri::command]
async fn open_chat_feed_profile(
    app: AppHandle,
    profile_id: Option<String>,
) -> Result<(), String> {
    open_chat_feed_window(&app, false, profile_id.as_deref())
}

#[tauri::command]
async fn summon_chat_feed_profile(
    app: AppHandle,
    profile_id: Option<String>,
) -> Result<(), String> {
    open_chat_feed_window(&app, true, profile_id.as_deref())
}

#[tauri::command]
fn apply_shortcut(
    app: AppHandle,
    state: State<'_, Mutex<ServerRuntime>>,
    shortcut: String,
    lock_shortcut: Option<String>,
    find_shortcut: Option<String>,
    feed_shortcut: Option<String>,
    feed_lock_shortcut: Option<String>,
    feed_opacity_shortcut: Option<String>,
    feed_ghost_shortcut: Option<String>,
) -> bool {
    let lock = lock_shortcut.unwrap_or_else(|| "Ctrl+Alt+L".to_string());
    let port = state.lock().map(|runtime| runtime.port).unwrap_or(4848);
    let find = find_shortcut
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| {
            let from_state = pinned_settings_from_state(port).5;
            if from_state.trim().is_empty() {
                DEFAULT_PIN_FIND_SHORTCUT.to_string()
            } else {
                from_state
            }
        });
    let feed_defaults = feed_settings_snapshot(port, None).unwrap_or_default();
    let feed = feed_shortcut
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| {
            if feed_defaults.shortcut.trim().is_empty() {
                DEFAULT_CHAT_FEED_SHORTCUT.to_string()
            } else {
                feed_defaults.shortcut.clone()
            }
        });
    let feed_lock = feed_lock_shortcut
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| {
            if feed_defaults.lock_shortcut.trim().is_empty() {
                DEFAULT_CHAT_FEED_LOCK_SHORTCUT.to_string()
            } else {
                feed_defaults.lock_shortcut.clone()
            }
        });
    let feed_opacity = feed_opacity_shortcut
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| {
            if feed_defaults.opacity_shortcut.trim().is_empty() {
                DEFAULT_CHAT_FEED_OPACITY_SHORTCUT.to_string()
            } else {
                feed_defaults.opacity_shortcut.clone()
            }
        });
    let feed_ghost = feed_ghost_shortcut
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| {
            if feed_defaults.ghost_shortcut.trim().is_empty() {
                DEFAULT_CHAT_FEED_GHOST_SHORTCUT.to_string()
            } else {
                feed_defaults.ghost_shortcut.clone()
            }
        });
    register_pin_shortcuts(
        &app,
        &shortcut,
        &lock,
        &find,
        &feed,
        &feed_lock,
        &feed_opacity,
        &feed_ghost,
    )
}

#[tauri::command]
fn close_window(window: WebviewWindow) {
    let _ = window.close();
}

#[tauri::command]
fn toggle_pin(window: WebviewWindow) -> bool {
    let next = !window.is_always_on_top().unwrap_or(true);
    let _ = window.set_always_on_top(next);
    next
}

#[tauri::command]
fn set_always_on_top(window: WebviewWindow, always_on_top: bool) -> bool {
    if is_feed_window_label(window.label()) {
        let _ = window.set_always_on_top(always_on_top);
    }
    window.is_always_on_top().unwrap_or(always_on_top)
}

#[tauri::command]
fn start_dragging(
    window: WebviewWindow,
    state: State<'_, PinLockState>,
    feed_state: State<'_, FeedLockState>,
) {
    if is_feed_window_label(window.label()) {
        let locked = feed_state
            .locked
            .lock()
            .map(|map| map.get(window.label()).copied().unwrap_or(false))
            .unwrap_or(false);
        if locked {
            return;
        }
    } else if state.locked.lock().map(|locked| *locked).unwrap_or(false) {
        return;
    }
    let _ = window.start_dragging();
}

#[tauri::command]
fn start_resize_dragging(
    window: WebviewWindow,
    state: State<'_, PinLockState>,
    direction: String,
) -> Result<(), String> {
    if window.label() != "pin" {
        return Err("Only the pinned chat window can be resized.".to_string());
    }
    if state.locked.lock().map(|locked| *locked).unwrap_or(false) {
        return Err("Pinned chat is locked.".to_string());
    }
    let resize_direction = match direction.as_str() {
        "North" | "north" => tauri_runtime::ResizeDirection::North,
        "NorthEast" | "northEast" | "northeast" => tauri_runtime::ResizeDirection::NorthEast,
        "NorthWest" | "northWest" | "northwest" => tauri_runtime::ResizeDirection::NorthWest,
        "South" | "south" => tauri_runtime::ResizeDirection::South,
        "SouthEast" | "southEast" | "southeast" => tauri_runtime::ResizeDirection::SouthEast,
        "SouthWest" | "southWest" | "southwest" => tauri_runtime::ResizeDirection::SouthWest,
        "East" | "east" => tauri_runtime::ResizeDirection::East,
        "West" | "west" => tauri_runtime::ResizeDirection::West,
        _ => return Err(format!("Unknown resize direction: {direction}")),
    };
    let raw = window.as_ref().window();
    raw.start_resize_dragging(resize_direction)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn set_pin_locked(
    window: WebviewWindow,
    state: State<'_, PinLockState>,
    locked: bool,
) -> bool {
    if window.label() == "pin" {
        if let Ok(mut current) = state.locked.lock() {
            *current = locked;
        }
        apply_pin_lock_state(&window, locked);
    }
    locked
}

#[tauri::command]
fn set_feed_locked(
    window: WebviewWindow,
    state: State<'_, FeedLockState>,
    locked: bool,
) -> bool {
    if is_feed_window_label(window.label()) {
        if let Ok(mut current) = state.locked.lock() {
            current.insert(window.label().to_string(), locked);
        }
        apply_feed_lock_state(&window, locked);
    }
    locked
}

#[tauri::command]
fn set_window_size(window: WebviewWindow, width: f64, height: f64) {
    let _ = window.set_size(tauri::LogicalSize::new(width, height));
}

/// Windows 11 hides new notification-area icons in the overflow flyout by
/// default. Mark Chummy's existing NotifyIconSettings entry as promoted so the
/// tray icon stays visible in the taskbar instead of disappearing after the
/// controller window is closed.
#[cfg(target_os = "windows")]
fn promote_tray_icon() {
    use winreg::enums::{HKEY_CURRENT_USER, KEY_READ, KEY_WRITE};
    use winreg::RegKey;

    let Ok(executable) = std::env::current_exe() else {
        return;
    };
    let executable = executable.to_string_lossy().to_lowercase();
    let canonical = fs::canonicalize(&executable)
        .ok()
        .map(|path| path.to_string_lossy().to_lowercase())
        .unwrap_or_default();
    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let Ok(settings) = hkcu
        .open_subkey_with_flags("Control Panel\\NotifyIconSettings", KEY_READ | KEY_WRITE)
    else {
        return;
    };
    let keys = settings.enum_keys().collect::<Vec<_>>();
    for key_name in keys.into_iter().flatten() {
        let Ok(entry) = settings.open_subkey_with_flags(&key_name, KEY_READ | KEY_WRITE) else {
            continue;
        };
        let Ok(path) = entry.get_value::<String, _>("ExecutablePath") else {
            continue;
        };
        let normalized = path.trim().to_lowercase();
        let normalized_canonical = fs::canonicalize(path.trim())
            .ok()
            .map(|value| value.to_string_lossy().to_lowercase())
            .unwrap_or_default();
        if normalized == executable
            || (!canonical.is_empty() && normalized_canonical == canonical)
        {
            let _ = entry.set_value("IsPromoted", &1u32);
        }
    }
}

#[cfg(not(target_os = "windows"))]
fn promote_tray_icon() {}

fn schedule_tray_promotion() {
    #[cfg(target_os = "windows")]
    {
        std::thread::spawn(|| {
            for delay_ms in [350u64, 900, 1800] {
                std::thread::sleep(Duration::from_millis(delay_ms));
                promote_tray_icon();
            }
        });
    }
}

fn show_controller(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("controller") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn quit_application(app: &AppHandle) {
    if let Some(state) = app.try_state::<Mutex<ServerRuntime>>() {
        if let Ok(mut runtime) = state.lock() {
            stop_server_child(&mut runtime);
        }
    }
    app.exit(0);
}

/// WebView2 refuses to start from a low-integrity build folder. When the
/// repository copy in `bin/Chummy.exe` is launched directly, transparently
/// relocate to the user's LocalAppData and run from there. Installed copies
/// already carry their resources next to the executable and are left alone.
fn maybe_self_stage() {
    let Ok(executable) = std::env::current_exe() else {
        return;
    };
    let Some(executable_dir) = executable.parent() else {
        return;
    };
    let base_dir = std::env::var("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|_| std::env::temp_dir());
    let staged_dir = base_dir.join("Chummy");
    if executable_dir == staged_dir {
        return;
    }
    let repo_layout = executable_dir.file_name().and_then(|name| name.to_str()) == Some("bin")
        && executable_dir
            .parent()
            .map(|root| {
                root.join("scripts").join("launcher.mjs").exists()
                    && server_entry(root).exists()
            })
            .unwrap_or(false);
    if !repo_layout {
        return;
    }
    if fs::create_dir_all(&staged_dir).is_err() {
        return;
    }
    let staged = staged_dir.join("Chummy.exe");
    let needs_copy = match (fs::metadata(&executable), fs::metadata(&staged)) {
        (Ok(source), Ok(target)) => {
            source.len() != target.len()
                || source.modified().ok() > target.modified().ok()
        }
        (Ok(_), Err(_)) => true,
        _ => false,
    };
    if needs_copy {
        let _ = fs::copy(&executable, &staged);
    }
    if !staged.exists() {
        return;
    }
    let mut args = std::env::args_os();
    args.next();
    if Command::new(&staged).args(args).spawn().is_ok() {
        std::process::exit(0);
    }
}

fn main() {
    maybe_self_stage();
    let args: Vec<String> = std::env::args().collect();

    let executable_dir = std::env::current_exe()
        .ok()
        .and_then(|path| path.parent().map(Path::to_path_buf));
    let default_root = executable_dir
        .as_ref()
        .and_then(|dir| {
            if dir.file_name().and_then(|name| name.to_str()) == Some("bin") {
                dir.parent().map(Path::to_path_buf)
            } else {
                Some(dir.clone())
            }
        })
        .or_else(|| std::env::current_dir().ok())
        .unwrap_or_else(|| PathBuf::from("."));
    let root = arg_value(&args, "--root")
        .map(PathBuf::from)
        .or_else(|| std::env::var("CHUMMY_ROOT").ok().map(PathBuf::from))
        .unwrap_or(default_root);
    let port = arg_value(&args, "--port")
        .and_then(|value| value.parse::<u16>().ok())
        .unwrap_or(4848);
    let mode = match arg_value(&args, "--mode").unwrap_or_else(|| "local".to_string()).as_str() {
        "lan" => "lan".to_string(),
        _ => "local".to_string(),
    };
    let node_bin = arg_value(&args, "--node")
        .or_else(|| std::env::var("CHUMMY_NODE").ok())
        .unwrap_or_else(|| "node".to_string());
    let shortcut = arg_value(&args, "--shortcut").unwrap_or_else(|| "Ctrl+Alt+M".to_string());
    let lock_shortcut =
        arg_value(&args, "--lock-shortcut").unwrap_or_else(|| "Ctrl+Alt+L".to_string());
    let find_shortcut =
        arg_value(&args, "--find-shortcut").unwrap_or_else(|| DEFAULT_PIN_FIND_SHORTCUT.to_string());
    let feed_shortcut =
        arg_value(&args, "--feed-shortcut").unwrap_or_else(|| DEFAULT_CHAT_FEED_SHORTCUT.to_string());
    let feed_lock_shortcut = arg_value(&args, "--feed-lock-shortcut")
        .unwrap_or_else(|| DEFAULT_CHAT_FEED_LOCK_SHORTCUT.to_string());
    let feed_opacity_shortcut = arg_value(&args, "--feed-opacity-shortcut")
        .unwrap_or_else(|| DEFAULT_CHAT_FEED_OPACITY_SHORTCUT.to_string());
    let feed_ghost_shortcut = arg_value(&args, "--feed-ghost-shortcut")
        .unwrap_or_else(|| DEFAULT_CHAT_FEED_GHOST_SHORTCUT.to_string());
    let open_on_start = has_flag(&args, "--pin");
    let open_dashboard_on_start = !has_flag(&args, "--no-open-dashboard");

    let data_dir = std::env::var("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|_| std::env::temp_dir())
        .join("Chummy");
    let _ = fs::create_dir_all(&data_dir);

    let runtime = ServerRuntime {
        root: root.clone(),
        port,
        mode: mode.clone(),
        node_bin,
        data_dir: data_dir.clone(),
        child: None,
        last_error: None,
    };

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_controller(app);
        }))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(Mutex::new(runtime))
        .manage(PinLockState {
            locked: Mutex::new(false),
        })
        .manage(FeedLockState {
            locked: Mutex::new(HashMap::new()),
        })
        .invoke_handler(tauri::generate_handler![
            controller_status,
            start_server,
            stop_server,
            restart_server,
            open_dashboard,
            open_pinned,
            summon_pin,
            find_pinned,
            open_chat_feed,
            summon_chat_feed,
            open_chat_feed_profile,
            summon_chat_feed_profile,
            apply_shortcut,
            close_window,
            toggle_pin,
            set_always_on_top,
            start_dragging,
            start_resize_dragging,
            set_pin_locked,
            set_feed_locked,
            set_window_size
        ])
        .setup(move |app| {
            let controller_data = data_dir.join("webview");
            let _ = fs::create_dir_all(&controller_data);
            let _controller = WebviewWindowBuilder::new(
                app,
                "controller",
                WebviewUrl::App("index.html".into()),
            )
            .title("Chummy Controller")
            .data_directory(controller_data)
            .inner_size(440.0, 680.0)
            .min_inner_size(400.0, 560.0)
            .resizable(true)
            .visible(true)
            .build()?;

            register_pin_shortcuts(
                app.handle(),
                &shortcut,
                &lock_shortcut,
                &find_shortcut,
                &feed_shortcut,
                &feed_lock_shortcut,
                &feed_opacity_shortcut,
                &feed_ghost_shortcut,
            );

            let state = app.state::<Mutex<ServerRuntime>>();
            {
                let mut runtime = state.lock().unwrap();
                if !server_entry(&runtime.root).exists() {
                    if let Ok(resource_root) = app.path().resource_dir() {
                        if server_entry(&resource_root).exists() {
                            runtime.root = resource_root;
                        }
                    }
                }
                if let Err(error) = start_server_inner(&mut runtime) {
                    runtime.last_error = Some(error);
                }
            }

            let menu_show = MenuItemBuilder::with_id("show_controller", "Show Controller")
                .build(app)?;
            let menu_dashboard =
                MenuItemBuilder::with_id("open_dashboard", "Open Dashboard").build(app)?;
            let menu_pin = MenuItemBuilder::with_id("open_pin", "Open Pinned Chat").build(app)?;
            let menu_find_pin = MenuItemBuilder::with_id("find_pin", "Find Pinned Chat").build(app)?;
            let menu_hide_pin =
                MenuItemBuilder::with_id("hide_pin", "Hide Pinned Chat").build(app)?;
            let menu_feed = MenuItemBuilder::with_id("open_feed", "Open Chat Feed Monitor")
                .build(app)?;
            let menu_find_feed = MenuItemBuilder::with_id("find_feed", "Find Chat Feed Monitor")
                .build(app)?;
            let menu_quit = MenuItemBuilder::with_id("quit", "Quit Chummy").build(app)?;
            let tray_menu = MenuBuilder::new(app)
                .items(&[
                    &menu_show,
                    &menu_dashboard,
                    &menu_pin,
                    &menu_find_pin,
                    &menu_hide_pin,
                    &menu_feed,
                    &menu_find_feed,
                    &menu_quit,
                ])
                .build()?;
            let mut tray_builder = TrayIconBuilder::with_id("chummy-tray")
                .menu(&tray_menu)
                .tooltip("Chummy Controller")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show_controller" => show_controller(app),
                    "open_dashboard" => {
                        let port = app.state::<Mutex<ServerRuntime>>().lock().unwrap().port;
                        open_url(&format!("http://127.0.0.1:{}", port));
                    }
                    "open_pin" => {
                        let state = app.state::<Mutex<ServerRuntime>>();
                        let (port, state_data_dir) = {
                            let runtime = state.lock().unwrap();
                            (runtime.port, runtime.data_dir.clone())
                        };
                        if server_healthy(port) {
                            let _ = ensure_pin_window(app, port, &state_data_dir, false);
                        }
                    }
                    "find_pin" => summon_pin_window(app),
                    "hide_pin" => {
                        if let Some(window) = app.get_webview_window("pin") {
                            let _ = window.hide();
                        }
                    }
                    "open_feed" => {
                        let _ = open_chat_feed_window(app, false, None);
                    }
                    "find_feed" => {
                        if let Some(window) = app.get_webview_window("feed") {
                            reveal_feed_window(app, &window);
                        } else {
                            let _ = open_chat_feed_window(app, true, None);
                        }
                    }
                    "quit" => quit_application(app),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_controller(tray.app_handle());
                    }
                });
            let tray_icon = app
                .default_window_icon()
                .cloned()
                .unwrap_or_else(|| tauri::include_image!("icons/32x32.png"));
            tray_builder = tray_builder.icon(tray_icon);
            promote_tray_icon();
            tray_builder.build(app)?;
            promote_tray_icon();
            schedule_tray_promotion();

            let handle = app.handle().clone();
            let data_for_thread = data_dir.clone();
            let should_open_dashboard = open_dashboard_on_start;
            std::thread::spawn(move || {
                let started = std::time::Instant::now();
                while started.elapsed() < Duration::from_secs(25) {
                    if server_healthy(port) {
                        break;
                    }
                    std::thread::sleep(Duration::from_millis(180));
                }
                if server_healthy(port) {
                    if should_open_dashboard {
                        open_url(&format!("http://127.0.0.1:{}", port));
                    }
                    if open_on_start {
                        let pin_handle = handle.clone();
                        let pin_data = data_for_thread.clone();
                        let _ = handle.run_on_main_thread(move || {
                            let _ = ensure_pin_window(&pin_handle, port, &pin_data, false);
                        });
                    }
                }
            });

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "controller" {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building Chummy desktop");

    app.run(|app_handle, event| {
        if let tauri::RunEvent::Exit = event {
            if let Some(state) = app_handle.try_state::<Mutex<ServerRuntime>>() {
                if let Ok(mut runtime) = state.lock() {
                    stop_server_child(&mut runtime);
                }
            }
        }
    });
}
