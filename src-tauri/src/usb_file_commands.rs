//! U 盘文件管理 Tauri 命令。

#[cfg(windows)]
use crate::usb_files;

#[cfg(windows)]
#[tauri::command]
pub fn list_usb_files(
    letter: String,
    folder: Option<String>,
) -> Result<Vec<usb_files::UsbFileEntry>, String> {
    usb_files::list_files(&letter, folder)
}

#[cfg(windows)]
#[tauri::command]
pub fn rename_usb_path(path: String, new_name: String) -> Result<String, String> {
    usb_files::rename_file(&path, &new_name)
}

#[cfg(windows)]
#[tauri::command]
pub fn delete_usb_path(path: String) -> Result<(), String> {
    usb_files::delete_path(&path)
}

#[cfg(windows)]
#[tauri::command]
pub fn create_usb_folder(parent: String, folder_name: Option<String>) -> Result<String, String> {
    usb_files::create_folder(&parent, folder_name)
}

#[cfg(windows)]
#[tauri::command]
pub fn move_usb_path(source: String, destination_dir: String) -> Result<String, String> {
    usb_files::move_path(&source, &destination_dir)
}

#[cfg(not(windows))]
#[tauri::command]
pub fn list_usb_files(
    _letter: String,
    _folder: Option<String>,
) -> Result<Vec<serde_json::Value>, String> {
    Err("当前系统不支持 U 盘文件管理".to_string())
}

#[cfg(not(windows))]
#[tauri::command]
pub fn rename_usb_path(_path: String, _new_name: String) -> Result<String, String> {
    Err("当前系统不支持 U 盘文件管理".to_string())
}

#[cfg(not(windows))]
#[tauri::command]
pub fn delete_usb_path(_path: String) -> Result<(), String> {
    Err("当前系统不支持 U 盘文件管理".to_string())
}

#[cfg(not(windows))]
#[tauri::command]
pub fn create_usb_folder(_parent: String, _folder_name: Option<String>) -> Result<String, String> {
    Err("当前系统不支持 U 盘文件管理".to_string())
}

#[cfg(not(windows))]
#[tauri::command]
pub fn move_usb_path(_source: String, _destination_dir: String) -> Result<String, String> {
    Err("当前系统不支持 U 盘文件管理".to_string())
}
