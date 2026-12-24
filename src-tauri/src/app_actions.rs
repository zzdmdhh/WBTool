//! 应用退出、外部链接和原生确认弹窗。

use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogResult};

const GITHUB_URL: &str = "https://github.com/zzdmdhh/WBTool";

#[tauri::command]
pub fn exit_app(app: AppHandle) {
    for (label, window) in app.webview_windows() {
        if label != "main" {
            let _ = window.close();
        }
    }

    app.exit(0);
}

#[tauri::command]
pub fn confirm_project_replace(app: AppHandle) -> String {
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
pub fn open_external_link(app: AppHandle, url: String) -> Result<(), String> {
    if url != GITHUB_URL {
        return Err("仅允许打开 WBTool GitHub 项目链接".to_string());
    }

    use tauri_plugin_opener::OpenerExt;

    app.opener()
        .open_url(GITHUB_URL, None::<&str>)
        .map_err(|error| format!("无法打开浏览器：{error}"))?;

    Ok(())
}
