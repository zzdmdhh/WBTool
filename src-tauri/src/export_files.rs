//! 白板导出对话框、工程文件读写和导出目录操作。

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

use tauri::AppHandle;
use tauri_plugin_dialog::DialogExt;

fn choose_save_path(
    app: &AppHandle,
    default_name: &str,
    description: &str,
    extension: &str,
) -> Result<Option<String>, String> {
    let selected_path = app
        .dialog()
        .file()
        .add_filter(description, &[extension])
        .set_file_name(default_name)
        .blocking_save_file();

    let Some(file_path) = selected_path else {
        return Ok(None);
    };

    let mut path = file_path
        .into_path()
        .map_err(|error| format!("{error} 无法解析用户选择的保存路径"))?;

    if path.extension().is_none() {
        path.set_extension(extension);
    }

    Ok(Some(path.to_string_lossy().into_owned()))
}

#[tauri::command]
pub fn choose_image_save_path(
    app: AppHandle,
    default_name: String,
) -> Result<Option<String>, String> {
    choose_save_path(&app, &default_name, "PNG 图片", "png")
}

#[tauri::command]
pub fn choose_pdf_save_path(
    app: AppHandle,
    default_name: String,
) -> Result<Option<String>, String> {
    choose_save_path(&app, &default_name, "PDF 文档", "pdf")
}

#[tauri::command]
pub fn choose_wbwb_save_path(
    app: AppHandle,
    default_name: String,
) -> Result<Option<String>, String> {
    choose_save_path(&app, &default_name, "WBTool 工程文件", "wbwb")
}

#[tauri::command]
pub fn choose_wbwb_open_path(app: AppHandle) -> Result<Option<String>, String> {
    let selected_path = app
        .dialog()
        .file()
        .add_filter("WBTool 工程文件", &["wbwb"])
        .blocking_pick_file();

    let Some(file_path) = selected_path else {
        return Ok(None);
    };

    let path = file_path
        .into_path()
        .map_err(|error| format!("{error} 无法解析用户选择的文件路径"))?;

    Ok(Some(path.to_string_lossy().into_owned()))
}

#[tauri::command]
pub fn read_text_file(path: String) -> Result<String, String> {
    fs::read_to_string(PathBuf::from(path)).map_err(|error| format!("{error} 无法读取工程文件"))
}

#[tauri::command]
pub fn write_binary_file(path: String, bytes: Vec<u8>) -> Result<(), String> {
    let target_path = PathBuf::from(path);

    if let Some(parent) = target_path.parent() {
        fs::create_dir_all(parent).map_err(|error| format!("{error} 无法创建保存目录"))?;
    }

    let mut file =
        fs::File::create(&target_path).map_err(|error| format!("{error} 无法创建文件"))?;
    file.write_all(&bytes)
        .map_err(|error| format!("{error} 写入文件失败"))?;

    Ok(())
}

#[tauri::command]
pub fn create_export_folder(parent: String, folder_name: String) -> Result<String, String> {
    let safe_name = Path::new(&folder_name)
        .file_name()
        .and_then(|name| name.to_str())
        .ok_or_else(|| "导出文件夹名称无效".to_string())?;

    let folder_path = PathBuf::from(parent).join(safe_name);
    fs::create_dir_all(&folder_path).map_err(|error| format!("{error} 无法创建导出文件夹"))?;

    Ok(folder_path.to_string_lossy().into_owned())
}

#[tauri::command]
pub fn pick_folder_dialog(app: AppHandle) -> Result<Option<String>, String> {
    let selected_folder = app.dialog().file().blocking_pick_folder();

    match selected_folder {
        None => Ok(None),
        Some(file_path) => {
            let path = file_path
                .into_path()
                .map_err(|error| format!("{error} 无法解析用户选择的文件夹"))?;
            Ok(Some(path.to_string_lossy().into_owned()))
        }
    }
}

#[tauri::command]
pub fn write_image_to_folder(
    folder: String,
    file_name: String,
    bytes: Vec<u8>,
) -> Result<String, String> {
    let folder_path = PathBuf::from(folder);
    fs::create_dir_all(&folder_path).map_err(|error| format!("{error} 无法创建导出文件夹"))?;

    let safe_name = Path::new(&file_name)
        .file_name()
        .and_then(|name| name.to_str())
        .ok_or_else(|| "图片文件名无效".to_string())?;

    let mut path = folder_path.join(safe_name);
    if path.extension().is_none() {
        path.set_extension("png");
    }

    let mut file = fs::File::create(&path).map_err(|error| format!("{error} 无法创建图片文件"))?;
    file.write_all(&bytes)
        .map_err(|error| format!("{error} 写入图片文件失败"))?;

    Ok(path.to_string_lossy().into_owned())
}
