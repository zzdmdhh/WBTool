//! WBTool 桌面端入口、模块注册和主窗口生命周期。

mod app_actions;
mod app_settings;
mod desktop_commands;
mod export_files;
mod external_apps;
mod removable_drives;
mod schedule_data;
mod storage;
mod usb_file_commands;
mod window_manager;

#[cfg(windows)]
mod desktop;
#[cfg(windows)]
mod usb_files;
#[cfg(windows)]
mod usb_ports;

use tauri::{Manager, WindowEvent};

use external_apps::ExternalProcessTracker;
use window_manager::NavigationState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(NavigationState::default())
        .manage(ExternalProcessTracker::default())
        .invoke_handler(tauri::generate_handler![
            app_actions::confirm_project_replace,
            app_actions::exit_app,
            app_actions::open_external_link,
            app_settings::load_settings,
            app_settings::save_settings,
            desktop_commands::list_desktop_items,
            export_files::choose_image_save_path,
            export_files::choose_pdf_save_path,
            export_files::choose_wbwb_open_path,
            export_files::choose_wbwb_save_path,
            export_files::create_export_folder,
            export_files::pick_folder_dialog,
            export_files::read_text_file,
            export_files::write_binary_file,
            export_files::write_image_to_folder,
            external_apps::open_desktop_item,
            external_apps::open_usb_file,
            removable_drives::list_removable_drives,
            schedule_data::load_schedule_data,
            schedule_data::save_schedule_data,
            usb_file_commands::create_usb_folder,
            usb_file_commands::delete_usb_path,
            usb_file_commands::list_usb_files,
            usb_file_commands::move_usb_path,
            usb_file_commands::rename_usb_path,
            window_manager::close_current_window,
            window_manager::consume_settings_intent,
            window_manager::fit_schedule_window,
            window_manager::open_child_window,
            window_manager::show_current_window,
        ])
        .on_window_event(|window, event| {
            let app = window.app_handle();

            if window.label() == "whiteboard"
                && matches!(
                    event,
                    WindowEvent::CloseRequested { .. } | WindowEvent::Destroyed
                )
            {
                window_manager::restore_main_window(app);
            }

            if window.label() == "main"
                && let WindowEvent::CloseRequested { .. } = event
            {
                for (label, child) in app.webview_windows() {
                    if label != "main" {
                        let _ = child.close();
                    }
                }
                app.exit(0);
            }
        })
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                window_manager::delayed_show(window, false);
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
