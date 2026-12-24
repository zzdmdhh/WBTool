//! 桌面图标列表 Tauri 命令。

#[cfg(windows)]
#[tauri::command]
pub fn list_desktop_items() -> Vec<crate::desktop::DesktopItem> {
    crate::desktop::list_items()
}

#[cfg(not(windows))]
#[tauri::command]
pub fn list_desktop_items() -> Vec<serde_json::Value> {
    Vec::new()
}
