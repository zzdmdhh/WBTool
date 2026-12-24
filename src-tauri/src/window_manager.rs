//! 主窗口与白板、课程表、设置子窗口的创建、聚焦和恢复逻辑。

use std::sync::Mutex;
use std::time::Duration;

use tauri::{
    Emitter, LogicalPosition, LogicalSize, Manager, State, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder,
};

#[derive(Default)]
pub struct NavigationState(pub Mutex<Option<String>>);

pub(crate) fn delayed_show(window: WebviewWindow, minimize_main: bool) {
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(5));
        let _ = window.show();
        let _ = window.set_focus();

        if minimize_main {
            minimize_main_window(window.app_handle());
        }
    });
}

pub fn focus_existing_window(window: &WebviewWindow) {
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
}

pub fn minimize_main_window(app: &tauri::AppHandle) {
    if let Some(main_window) = app.get_webview_window("main") {
        let _ = main_window.minimize();
    }
}

pub fn restore_main_window(app: &tauri::AppHandle) {
    if let Some(main_window) = app.get_webview_window("main") {
        let _ = main_window.unminimize();
        let _ = main_window.show();
        let _ = main_window.set_fullscreen(true);
        let _ = main_window.set_focus();
    }
}

#[tauri::command]
pub fn show_current_window(window: WebviewWindow) {
    let _ = window.show();
    let _ = window.set_focus();

    if window.label() == "whiteboard" {
        minimize_main_window(window.app_handle());
    }
}

#[tauri::command]
pub fn close_current_window(window: WebviewWindow) {
    let _ = window.close();
}

#[tauri::command]
pub fn fit_schedule_window(window: WebviewWindow, width: f64, height: f64) -> Result<(), String> {
    if window.label() != "schedule" {
        return Ok(());
    }

    let monitor = window
        .primary_monitor()
        .map_err(|error| format!("无法获取主显示器：{error}"))?
        .ok_or_else(|| "未找到可用显示器".to_string())?;

    let scale_factor = monitor.scale_factor();
    let screen_size = monitor.size().to_logical::<f64>(scale_factor);
    let target_width = width
        .ceil()
        .clamp(720.0, (screen_size.width - 24.0).max(720.0));
    let target_height = height
        .ceil()
        .clamp(64.0, (screen_size.height - 24.0).max(64.0));
    let x = ((screen_size.width - target_width) / 2.0).max(0.0);

    window
        .set_size(LogicalSize::new(target_width, target_height))
        .map_err(|error| format!("无法调整课程表尺寸：{error}"))?;
    window
        .set_position(LogicalPosition::new(x, 0.0))
        .map_err(|error| format!("无法调整课程表位置：{error}"))?;

    Ok(())
}

#[tauri::command]
pub fn consume_settings_intent(
    intent: State<'_, NavigationState>,
) -> Result<Option<String>, String> {
    let mut stored = intent
        .0
        .lock()
        .map_err(|_| "设置导航状态不可用".to_string())?;
    Ok(stored.take())
}

#[tauri::command]
pub async fn open_child_window(
    app: tauri::AppHandle,
    window_kind: String,
    section: Option<String>,
) -> Result<(), String> {
    match window_kind.as_str() {
        "whiteboard" => open_whiteboard_window(&app),
        "schedule" => open_schedule_window(&app),
        "settings" => open_settings_window(&app, section.unwrap_or_else(|| "general".to_string())),
        _ => Err(format!("未知窗口类型：{window_kind}")),
    }
}

fn open_whiteboard_window(app: &tauri::AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("whiteboard") {
        focus_existing_window(&window);
        minimize_main_window(app);
        return Ok(());
    }

    let window =
        WebviewWindowBuilder::new(app, "whiteboard", WebviewUrl::App("whiteboard.html".into()))
            .title("WBTool_白板")
            .inner_size(1280.0, 800.0)
            .min_inner_size(960.0, 600.0)
            .resizable(true)
            .fullscreen(true)
            .decorations(false)
            .visible(false)
            .build()
            .map_err(|error| format!("无法打开白板窗口：{error}"))?;

    delayed_show(window, true);
    Ok(())
}

fn open_schedule_window(app: &tauri::AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("schedule") {
        focus_existing_window(&window);
        return Ok(());
    }

    let monitor = app
        .primary_monitor()
        .map_err(|error| format!("无法获取主显示器：{error}"))?
        .ok_or_else(|| "未找到可用显示器".to_string())?;
    let screen_size = monitor.size().to_logical::<f64>(monitor.scale_factor());
    let schedule_width = 1080.0_f64.min(screen_size.width - 24.0).max(720.0);
    let schedule_x = ((screen_size.width - schedule_width) / 2.0).max(0.0);

    let window =
        WebviewWindowBuilder::new(app, "schedule", WebviewUrl::App("schedule.html".into()))
            .title("WBTool_课程表")
            .inner_size(schedule_width, 64.0)
            .min_inner_size(720.0, 64.0)
            .max_inner_size(screen_size.width, screen_size.height)
            .position(schedule_x, 0.0)
            .resizable(false)
            .decorations(false)
            .always_on_top(true)
            .visible(false)
            .build()
            .map_err(|error| format!("无法打开课程表窗口：{error}"))?;

    let _ = window.set_size(LogicalSize::new(schedule_width, 64.0));
    let _ = window.set_position(LogicalPosition::new(schedule_x, 0.0));

    delayed_show(window, false);
    Ok(())
}

fn open_settings_window(app: &tauri::AppHandle, section: String) -> Result<(), String> {
    if let Ok(mut stored) = app.state::<NavigationState>().0.lock() {
        *stored = Some(section.clone());
    }

    if let Some(window) = app.get_webview_window("settings") {
        focus_existing_window(&window);
        let _ = window.emit("settings:navigate", section);
        return Ok(());
    }

    let window =
        WebviewWindowBuilder::new(app, "settings", WebviewUrl::App("settings.html".into()))
            .title("WBTool_设置与关于")
            .inner_size(1040.0, 720.0)
            .min_inner_size(860.0, 600.0)
            .center()
            .resizable(true)
            .decorations(true)
            .visible(false)
            .build()
            .map_err(|error| format!("无法打开设置窗口：{error}"))?;

    delayed_show(window, false);
    Ok(())
}
