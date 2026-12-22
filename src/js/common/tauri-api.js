// Tauri IPC、子窗口管理、窗口关闭和事件监听的统一封装。
export function getTauri() {
  return window.__TAURI__ || null;
}

export function hasTauri() {
  return typeof window.__TAURI__?.core?.invoke === "function";
}

export async function invoke(command, args = {}) {
  const tauri = getTauri();

  if (!tauri?.core?.invoke) {
    throw new Error(`Tauri IPC 不可用：${command}`);
  }

  return tauri.core.invoke(command, args);
}

export async function openChildWindow(windowKind, section = null) {
  return invoke("open_child_window", { windowKind, section });
}

export async function closeCurrentWindow() {
  try {
    await invoke("close_current_window");
    return;
  } catch {
    // 浏览器调试环境中退回普通关窗。
  }

  window.close();
}

export async function exitApplication() {
  try {
    await invoke("exit_app");
    return;
  } catch {
    // 进程退出时 IPC 可能被中断，继续使用浏览器兜底。
  }

  window.close();
}

export function listenTauriEvent(eventName, handler) {
  const listen = window.__TAURI__?.event?.listen;
  if (typeof listen !== "function") return () => {};

  let unlisten = null;
  let cancelled = false;

  listen(eventName, (event) => {
    handler(event.payload, event);
  })
    .then((dispose) => {
      if (cancelled) dispose();
      else unlisten = dispose;
    })
    .catch(() => {
      // 事件权限或运行环境不可用时不影响页面主流程。
    });

  return () => {
    cancelled = true;
    if (typeof unlisten === "function") unlisten();
  };
}
