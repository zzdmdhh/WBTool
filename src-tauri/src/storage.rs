//! 本机应用数据目录定位。

use std::path::PathBuf;

use tauri::{AppHandle, Manager};

pub fn app_data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let legacy_config_dir = app
        .path()
        .app_config_dir()
        .map_err(|error| format!("{error} 无法获取应用配置目录"))?;

    let roaming_dir = legacy_config_dir
        .parent()
        .ok_or_else(|| "无法定位 AppData 配置根目录".to_string())?;
    let data_dir = roaming_dir.join("wbtool");

    std::fs::create_dir_all(&data_dir).map_err(|error| format!("{error} 无法创建应用数据目录"))?;

    Ok(data_dir)
}
