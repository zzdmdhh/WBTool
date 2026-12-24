//! 应用设置结构、settings.json 读写和设置变更事件。

use std::fs;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};

use crate::storage::app_data_dir;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UsbPortConfig {
    pub id: String,
    pub name: String,
    pub rule: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct AppSettings {
    pub desktop_icons_enabled: bool,
    pub smart_info_enabled: bool,
    pub usb_detection_enabled: bool,
    pub slogan_enabled: bool,
    pub slogan_text: String,
    pub slogan_font_size: u32,
    pub slogan_color: String,
    pub clock_enabled: bool,
    pub clock_font_size: u32,
    pub clock_color: String,
    pub usb_ports: Vec<UsbPortConfig>,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            desktop_icons_enabled: true,
            smart_info_enabled: true,
            usb_detection_enabled: true,
            slogan_enabled: true,
            slogan_text: String::new(),
            slogan_font_size: 24,
            slogan_color: "#111827".to_string(),
            clock_enabled: true,
            clock_font_size: 36,
            clock_color: "#000000".to_string(),
            usb_ports: Vec::new(),
        }
    }
}

fn settings_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let data_dir = app_data_dir(app)?;
    let settings_path = data_dir.join("settings.json");

    if !settings_path.exists()
        && let Ok(legacy_config_dir) = app.path().app_config_dir()
    {
        let legacy_settings_path = legacy_config_dir.join("settings.json");
        if legacy_settings_path.exists() {
            let _ = fs::copy(&legacy_settings_path, &settings_path);
        }
    }

    Ok(settings_path)
}

#[tauri::command]
pub fn load_settings(app: AppHandle) -> Result<AppSettings, String> {
    let path = settings_file_path(&app)?;

    if !path.exists() {
        return Ok(AppSettings::default());
    }

    let content = fs::read_to_string(&path).map_err(|error| format!("{error} 无法读取配置文件"))?;
    Ok(serde_json::from_str::<AppSettings>(&content).unwrap_or_default())
}

#[tauri::command]
pub fn save_settings(app: AppHandle, settings: AppSettings) -> Result<AppSettings, String> {
    let path = settings_file_path(&app)?;
    let json = serde_json::to_string_pretty(&settings)
        .map_err(|error| format!("{error} 无法序列化配置"))?;

    fs::write(&path, json).map_err(|error| format!("{error} 无法写入配置文件"))?;
    let _ = app.emit("settings-changed", settings.clone());

    Ok(settings)
}
