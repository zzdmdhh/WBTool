// 页面首帧绘制完成后通知桌面端显示当前窗口。
import { invoke } from "./tauri-api.js";

/**
 * 页面完成首帧渲染后通知 Rust 显示当前窗口。
 * 窗口初始隐藏，用于避开 WebView2 初始化和全屏切换时的异常底色闪烁。
 */
export function notifyPageReady() {
  const showWindow = () => {
    invoke("show_current_window").catch(() => {
      // 浏览器调试或 IPC 不可用时忽略，不影响页面本身。
    });
  };

  requestAnimationFrame(() => {
    requestAnimationFrame(showWindow);
  });
}
