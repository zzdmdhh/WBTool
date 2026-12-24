//! WBTool 桌面端命令、多窗口生命周期、配置持久化和文件导出实现。

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{
    Emitter, LogicalSize, Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
    WindowEvent,
};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogResult};

const GITHUB_URL: &str = "https://github.com/zzdmdhh/WBTool";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct AppSettings {
    desktop_icons_enabled: bool,
    smart_info_enabled: bool,
    usb_detection_enabled: bool,
    slogan_enabled: bool,
    slogan_text: String,
    slogan_font_size: u32,
    slogan_color: String,
    clock_enabled: bool,
    clock_font_size: u32,
    clock_color: String,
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
        }
    }
}

fn app_data_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let legacy_config_dir = app
        .path()
        .app_config_dir()
        .map_err(|error| format!("{error} 无法获取应用配置目录"))?;

    let roaming_dir = legacy_config_dir
        .parent()
        .ok_or_else(|| "无法定位 AppData 配置根目录".to_string())?;
    let data_dir = roaming_dir.join("wbtool");

    fs::create_dir_all(&data_dir).map_err(|error| format!("{error} 无法创建应用数据目录"))?;
    Ok(data_dir)
}

fn settings_file_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let config_dir = app_data_dir(app)?;
    let settings_path = config_dir.join("settings.json");

    if !settings_path.exists() {
        if let Ok(legacy_config_dir) = app.path().app_config_dir() {
            let legacy_settings_path = legacy_config_dir.join("settings.json");
            if legacy_settings_path.exists() {
                let _ = fs::copy(&legacy_settings_path, &settings_path);
            }
        }
    }

    Ok(settings_path)
}

fn schedule_fallback_show(window: WebviewWindow, minimize_main: bool) {
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(5));
        let _ = window.show();
        let _ = window.set_focus();

        if minimize_main {
            minimize_main_window(window.app_handle());
        }
    });
}

fn focus_existing_window(window: &WebviewWindow) {
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
}

fn minimize_main_window(app: &tauri::AppHandle) {
    if let Some(main_window) = app.get_webview_window("main") {
        let _ = main_window.minimize();
    }
}

fn restore_main_window(app: &tauri::AppHandle) {
    if let Some(main_window) = app.get_webview_window("main") {
        let _ = main_window.unminimize();
        let _ = main_window.show();
        let _ = main_window.set_focus();
    }
}

#[tauri::command]
fn exit_app(app: tauri::AppHandle) {
    // 主程序退出前主动关闭所有子窗口，避免 WebView 进程或无边框窗口残留。
    for (label, window) in app.webview_windows() {
        if label != "main" {
            let _ = window.close();
        }
    }

    app.exit(0);
}

#[tauri::command]
fn show_current_window(window: WebviewWindow) {
    let _ = window.show();
    let _ = window.set_focus();

    if window.label() == "whiteboard" {
        minimize_main_window(window.app_handle());
    }
}

#[tauri::command]
fn close_current_window(window: WebviewWindow) {
    // 子窗口关闭只结束对应模块，不调用 app.exit，主窗口和其他模块继续运行。
    let _ = window.close();
}

#[tauri::command]
fn load_settings(app: tauri::AppHandle) -> Result<AppSettings, String> {
    let path = settings_file_path(&app)?;

    if !path.exists() {
        return Ok(AppSettings::default());
    }

    let content = fs::read_to_string(&path).map_err(|error| format!("{error} 无法读取配置文件"))?;

    let settings = serde_json::from_str::<AppSettings>(&content).unwrap_or_default();
    Ok(settings)
}

#[tauri::command]
fn save_settings(app: tauri::AppHandle, settings: AppSettings) -> Result<AppSettings, String> {
    let path = settings_file_path(&app)?;
    let json = serde_json::to_string_pretty(&settings)
        .map_err(|error| format!("{error} 无法序列化配置"))?;

    fs::write(&path, json).map_err(|error| format!("{error} 无法写入配置文件"))?;

    // 已打开的白板窗口可实时响应设置变化。
    let _ = app.emit("settings-changed", settings.clone());
    Ok(settings)
}

fn schedule_file_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(app_data_dir(app)?.join("schedule.json"))
}

fn default_schedule_data() -> serde_json::Value {
    serde_json::json!({
        "version": 1,
        "courses": []
    })
}

#[tauri::command]
fn load_schedule_data(app: tauri::AppHandle) -> Result<serde_json::Value, String> {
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
    let data = serde_json::from_str::<serde_json::Value>(&content)
        .map_err(|error| format!("{error} 课程表数据格式无效"))?;
    Ok(data)
}

#[tauri::command]
fn save_schedule_data(app: tauri::AppHandle, data: serde_json::Value) -> Result<(), String> {
    let path = schedule_file_path(&app)?;
    let json = serde_json::to_string_pretty(&data)
        .map_err(|error| format!("{error} 无法序列化课程表数据"))?;
    fs::write(&path, json).map_err(|error| format!("{error} 无法写入课程表数据文件"))?;
    Ok(())
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct RemovableDrive {
    letter: String,
    label: String,
}

#[cfg(windows)]
mod removable_drives {
    use super::RemovableDrive;
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;

    const DRIVE_REMOVABLE: u32 = 2;

    unsafe extern "system" {
        fn GetLogicalDrives() -> u32;
        fn GetDriveTypeW(root_path_name: *const u16) -> u32;
        fn GetVolumeInformationW(
            root_path_name: *const u16,
            volume_name_buffer: *mut u16,
            volume_name_size: u32,
            volume_serial_number: *mut u32,
            maximum_component_length: *mut u32,
            file_system_flags: *mut u32,
            file_system_name_buffer: *mut u16,
            file_system_name_size: u32,
        ) -> i32;
    }

    fn to_wide(value: &str) -> Vec<u16> {
        OsStr::new(value)
            .encode_wide()
            .chain(std::iter::once(0))
            .collect()
    }

    fn volume_label(root_path: &[u16]) -> String {
        let mut buffer = [0u16; 261];
        let success = unsafe {
            GetVolumeInformationW(
                root_path.as_ptr(),
                buffer.as_mut_ptr(),
                buffer.len() as u32,
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                0,
            )
        };

        if success == 0 {
            return String::new();
        }

        let length = buffer.iter().position(|value| *value == 0).unwrap_or(0);
        String::from_utf16_lossy(&buffer[..length])
    }

    pub fn list() -> Vec<RemovableDrive> {
        let mut drives = Vec::new();
        let logical_drives = unsafe { GetLogicalDrives() };

        for index in 0..26u32 {
            if logical_drives & (1 << index) == 0 {
                continue;
            }

            let letter = format!("{}:", char::from(b'A' + index as u8));
            let root = format!("{letter}\\");
            let root_wide = to_wide(&root);

            if unsafe { GetDriveTypeW(root_wide.as_ptr()) } != DRIVE_REMOVABLE {
                continue;
            }

            drives.push(RemovableDrive {
                letter,
                label: volume_label(&root_wide),
            });
        }

        drives
    }
}

#[cfg(not(windows))]
mod removable_drives {
    use super::RemovableDrive;

    pub fn list() -> Vec<RemovableDrive> {
        Vec::new()
    }
}

#[tauri::command]
fn list_removable_drives() -> Vec<RemovableDrive> {
    removable_drives::list()
}

#[tauri::command]
fn consume_settings_intent(
    intent: State<'_, Mutex<Option<String>>>,
) -> Result<Option<String>, String> {
    let mut stored = intent
        .lock()
        .map_err(|_| "设置导航状态不可用".to_string())?;
    Ok(stored.take())
}

#[tauri::command]
async fn open_child_window(
    app: tauri::AppHandle,
    window_kind: String,
    section: Option<String>,
) -> Result<(), String> {
    match window_kind.as_str() {
        "whiteboard" => {
            if let Some(window) = app.get_webview_window("whiteboard") {
                focus_existing_window(&window);
                minimize_main_window(&app);
                return Ok(());
            }

            let window = WebviewWindowBuilder::new(
                &app,
                "whiteboard",
                WebviewUrl::App("whiteboard.html".into()),
            )
            .title("WBTool_白板")
            .inner_size(1280.0, 800.0)
            .min_inner_size(960.0, 600.0)
            .resizable(true)
            .fullscreen(true)
            .decorations(false)
            .visible(false)
            .build()
            .map_err(|error| format!("无法打开白板窗口：{error}"))?;

            schedule_fallback_show(window, true);
            Ok(())
        }
        "schedule" => {
            if let Some(window) = app.get_webview_window("schedule") {
                focus_existing_window(&window);
                return Ok(());
            }

            let monitor = app
                .primary_monitor()
                .map_err(|error| format!("无法获取主显示器：{error}"))?
                .ok_or_else(|| "未找到可用显示器".to_string())?;
            let schedule_width = monitor.size().width as f64 / monitor.scale_factor();

            let window = WebviewWindowBuilder::new(
                &app,
                "schedule",
                WebviewUrl::App("schedule.html".into()),
            )
            .title("WBTool_课程表")
            .inner_size(schedule_width, 64.0)
            .min_inner_size(320.0, 64.0)
            .max_inner_size(schedule_width, 64.0)
            .position(0.0, 0.0)
            .resizable(false)
            .decorations(false)
            .always_on_top(true)
            .visible(false)
            .build()
            .map_err(|error| format!("无法打开课程表窗口：{error}"))?;

            let _ = window.set_size(LogicalSize::new(schedule_width, 64.0));
            let _ = window.set_position(tauri::LogicalPosition::new(0.0, 0.0));

            schedule_fallback_show(window, false);
            Ok(())
        }
        "settings" => {
            let target_section = section.unwrap_or_else(|| "general".to_string());

            if let Ok(mut stored) = app.state::<Mutex<Option<String>>>().lock() {
                *stored = Some(target_section.clone());
            }

            if let Some(window) = app.get_webview_window("settings") {
                focus_existing_window(&window);
                let _ = window.emit("settings:navigate", target_section);
                return Ok(());
            }

            let window = WebviewWindowBuilder::new(
                &app,
                "settings",
                WebviewUrl::App("settings.html".into()),
            )
            .title("WBTool_设置与关于")
            .inner_size(1040.0, 720.0)
            .min_inner_size(860.0, 600.0)
            .center()
            .resizable(true)
            .decorations(true)
            .visible(false)
            .build()
            .map_err(|error| format!("无法打开设置窗口：{error}"))?;

            schedule_fallback_show(window, false);
            Ok(())
        }
        _ => Err(format!("未知窗口类型：{window_kind}")),
    }
}

#[tauri::command]
fn choose_image_save_path(
    app: tauri::AppHandle,
    default_name: String,
) -> Result<Option<String>, String> {
    let selected_path = app
        .dialog()
        .file()
        .add_filter("PNG 图片", &["png"])
        .add_filter("JPEG 图片", &["jpg", "jpeg"])
        .set_file_name(default_name)
        .blocking_save_file();

    let Some(file_path) = selected_path else {
        return Ok(None);
    };

    let mut path = file_path
        .into_path()
        .map_err(|error| format!("{error} 无法解析用户选择的保存路径"))?;

    if path.extension().is_none() {
        path.set_extension("png");
    }

    Ok(Some(path.to_string_lossy().into_owned()))
}

#[tauri::command]
fn choose_pdf_save_path(
    app: tauri::AppHandle,
    default_name: String,
) -> Result<Option<String>, String> {
    let selected_path = app
        .dialog()
        .file()
        .add_filter("PDF 文档", &["pdf"])
        .set_file_name(default_name)
        .blocking_save_file();

    let Some(file_path) = selected_path else {
        return Ok(None);
    };

    let mut path = file_path
        .into_path()
        .map_err(|error| format!("{error} 无法解析用户选择的保存路径"))?;

    if path.extension().is_none() {
        path.set_extension("pdf");
    }

    Ok(Some(path.to_string_lossy().into_owned()))
}

#[tauri::command]
fn confirm_project_replace(app: tauri::AppHandle) -> String {
    let result = app
        .dialog()
        .message(
            "导入工程将替换当前全部页面。\n\n选择“是”：先保存当前白板工程，再选择要导入的文件；\n选择“否”：放弃当前未保存内容并继续导入；\n选择“取消”：中止导入。",
        )
        .title("导入 .wbwb 工程文件")
        .buttons(MessageDialogButtons::YesNoCancel)
        .blocking_show_with_result();

    match result {
        MessageDialogResult::Yes => "save".to_string(),
        MessageDialogResult::No => "discard".to_string(),
        _ => "cancel".to_string(),
    }
}

#[tauri::command]
fn choose_wbwb_save_path(
    app: tauri::AppHandle,
    default_name: String,
) -> Result<Option<String>, String> {
    let selected_path = app
        .dialog()
        .file()
        .add_filter("WBTool 工程文件", &["wbwb"])
        .set_file_name(default_name)
        .blocking_save_file();

    let Some(file_path) = selected_path else {
        return Ok(None);
    };

    let mut path = file_path
        .into_path()
        .map_err(|error| format!("{error} 无法解析用户选择的保存路径"))?;

    if path.extension().is_none() {
        path.set_extension("wbwb");
    }

    Ok(Some(path.to_string_lossy().into_owned()))
}

#[tauri::command]
fn choose_wbwb_open_path(app: tauri::AppHandle) -> Result<Option<String>, String> {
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
fn read_text_file(path: String) -> Result<String, String> {
    fs::read_to_string(PathBuf::from(path)).map_err(|error| format!("{error} 无法读取工程文件"))
}

#[tauri::command]
fn write_binary_file(path: String, bytes: Vec<u8>) -> Result<(), String> {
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
fn create_export_folder(parent: String, folder_name: String) -> Result<String, String> {
    let safe_name = Path::new(&folder_name)
        .file_name()
        .and_then(|name| name.to_str())
        .ok_or_else(|| "导出文件夹名称无效".to_string())?;

    let folder_path = PathBuf::from(parent).join(safe_name);
    fs::create_dir_all(&folder_path).map_err(|error| format!("{error} 无法创建导出文件夹"))?;

    Ok(folder_path.to_string_lossy().into_owned())
}

#[tauri::command]
fn pick_folder_dialog(app: tauri::AppHandle) -> Result<Option<String>, String> {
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
fn write_image_to_folder(
    folder: String,
    file_name: String,
    bytes: Vec<u8>,
) -> Result<String, String> {
    let folder_path = PathBuf::from(folder);
    fs::create_dir_all(&folder_path).map_err(|error| format!("{error} 无法创建导出文件夹"))?;

    // 文件名由程序生成，这里仍只取 file_name，避免路径穿越。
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

#[tauri::command]
fn open_external_link(app: tauri::AppHandle, url: String) -> Result<(), String> {
    if url != GITHUB_URL {
        return Err("仅允许打开 WBTool GitHub 项目链接".to_string());
    }

    use tauri_plugin_opener::OpenerExt;

    app.opener()
        .open_url(GITHUB_URL, None::<&str>)
        .map_err(|error| format!("无法打开浏览器：{error}"))?;

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(Mutex::new(None::<String>))
        .invoke_handler(tauri::generate_handler![
            exit_app,
            show_current_window,
            close_current_window,
            open_child_window,
            load_settings,
            save_settings,
            load_schedule_data,
            save_schedule_data,
            list_removable_drives,
            consume_settings_intent,
            choose_image_save_path,
            choose_pdf_save_path,
            confirm_project_replace,
            choose_wbwb_save_path,
            choose_wbwb_open_path,
            read_text_file,
            write_binary_file,
            create_export_folder,
            pick_folder_dialog,
            write_image_to_folder,
            open_external_link
        ])
        .on_window_event(|window, event| {
            let app = window.app_handle();

            // 白板正常关闭或异常销毁时恢复主窗口，避免主窗口一直保持最小化。
            if window.label() == "whiteboard"
                && matches!(
                    event,
                    WindowEvent::CloseRequested { .. } | WindowEvent::Destroyed
                )
            {
                restore_main_window(app);
            }

            // 主窗口关闭代表整个程序退出；其他子窗口关闭使用默认行为，只关闭自身。
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { .. } = event {
                    for (label, child) in app.webview_windows() {
                        if label != "main" {
                            let _ = child.close();
                        }
                    }

                    app.exit(0);
                }
            }
        })
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                schedule_fallback_show(window, false);
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
