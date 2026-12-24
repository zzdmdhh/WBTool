//! 课程表本地 JSON 数据读写。

use std::fs;
use std::path::PathBuf;

use tauri::AppHandle;

use crate::storage::app_data_dir;

fn schedule_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app_data_dir(app)?.join("schedule.json"))
}

fn default_schedule_data() -> serde_json::Value {
    serde_json::json!({
        "version": 1,
        "courses": []
    })
}

#[tauri::command]
pub fn load_schedule_data(app: AppHandle) -> Result<serde_json::Value, String> {
    let path = schedule_file_path(&app)?;

    if !path.exists() {
        let default_data = default_schedule_data();
        let json = serde_json::to_string_pretty(&default_data)
            .map_err(|error| format!("{error} 无法序列化课程表数据"))?;
        fs::write(&path, json).map_err(|error| format!("{error} 无法写入课程表数据文件"))?;
        return Ok(default_data);
    }

    let content =
        fs::read_to_string(&path).map_err(|error| format!("{error} 无法读取课程表数据文件"))?;
    serde_json::from_str::<serde_json::Value>(&content)
        .map_err(|error| format!("{error} 课程表数据格式无效"))
}

#[tauri::command]
pub fn save_schedule_data(app: AppHandle, data: serde_json::Value) -> Result<(), String> {
    let path = schedule_file_path(&app)?;
    let json = serde_json::to_string_pretty(&data)
        .map_err(|error| format!("{error} 无法序列化课程表数据"))?;

    fs::write(&path, json).map_err(|error| format!("{error} 无法写入课程表数据文件"))?;
    Ok(())
}
