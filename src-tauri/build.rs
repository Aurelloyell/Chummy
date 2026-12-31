fn main() {
    let attributes = tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "controller_status",
            "start_server",
            "stop_server",
            "restart_server",
            "open_dashboard",
            "open_pinned",
            "summon_pin",
            "find_pinned",
            "open_chat_feed",
            "summon_chat_feed",
            "open_chat_feed_profile",
            "summon_chat_feed_profile",
            "apply_shortcut",
            "close_window",
            "toggle_pin",
            "set_always_on_top",
            "start_dragging",
            "start_resize_dragging",
            "set_pin_locked",
            "set_feed_locked",
            "set_window_size",
        ]),
    );
    tauri_build::try_build(attributes).expect("failed to run tauri-build");
}
