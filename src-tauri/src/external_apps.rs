//! 外部程序启动、进程退出跟踪和主窗口恢复。

use std::sync::atomic::{AtomicUsize, Ordering};

use tauri::{AppHandle, Manager};

use crate::window_manager::{minimize_main_window, restore_main_window};

#[derive(Default)]
pub struct ExternalProcessTracker {
    active_count: AtomicUsize,
}

#[cfg(windows)]
fn watch_process(app: AppHandle, process_handle: isize, tracker: &ExternalProcessTracker) {
    use windows_sys::Win32::Foundation::{CloseHandle, HANDLE};
    use windows_sys::Win32::System::Threading::WaitForSingleObject;

    if process_handle == 0 {
        return;
    }

    let previous = tracker.active_count.fetch_add(1, Ordering::SeqCst);
    if previous == usize::MAX {
        tracker.active_count.fetch_sub(1, Ordering::SeqCst);
        return;
    }

    std::thread::spawn(move || {
        let handle = process_handle as HANDLE;
        unsafe {
            let _ = WaitForSingleObject(handle, u32::MAX);
            let _ = CloseHandle(handle);
        }

        let previous_count = app
            .state::<ExternalProcessTracker>()
            .active_count
            .fetch_sub(1, Ordering::SeqCst);

        if previous_count == 1 {
            restore_main_window(&app);
        }
    });
}

#[cfg(windows)]
fn launch_and_track(
    app: &AppHandle,
    result: Result<crate::desktop::LaunchedProgram, String>,
) -> Result<(), String> {
    let launched = result?;
    minimize_main_window(app);

    let tracker = app.state::<ExternalProcessTracker>();
    watch_process(app.clone(), launched.process_handle, &tracker);
    Ok(())
}

#[cfg(windows)]
#[tauri::command]
pub fn open_desktop_item(app: AppHandle, kind: String, target: String) -> Result<(), String> {
    launch_and_track(&app, crate::desktop::open_item(&kind, &target))
}

#[cfg(windows)]
#[tauri::command]
pub fn open_usb_file(app: AppHandle, path: String) -> Result<(), String> {
    launch_and_track(&app, crate::desktop::open_path(&path))
}

#[cfg(not(windows))]
#[tauri::command]
pub fn open_desktop_item(_kind: String, _target: String) -> Result<(), String> {
    Err("当前系统不支持桌面图标打开".to_string())
}

#[cfg(not(windows))]
#[tauri::command]
pub fn open_usb_file(_path: String) -> Result<(), String> {
    Err("当前系统不支持 U 盘文件打开".to_string())
}
