// 课程表原型入口：加载本地数据、按内容调整窗口宽度并响应关闭。
import { closeCurrentWindow, invoke } from "../common/tauri-api.js";
import { notifyPageReady } from "../common/page-ready.js";
import { loadScheduleData } from "./schedule-store.js";

const closeButton = document.querySelector("#closeScheduleBtn");
const topBar = document.querySelector(".schedule-top-bar");

async function fitWindowToContent() {
  if (!topBar) return;

  // 等待字体和布局稳定后测量实际内容宽度，避免窗口先按默认宽度闪现。
  await document.fonts?.ready;
  await new Promise((resolve) => requestAnimationFrame(resolve));

  const width = Math.ceil(topBar.getBoundingClientRect().width + 2);
  try {
    await invoke("fit_schedule_window", { width });
  } catch (error) {
    console.warn("调整课程表宽度失败", error);
  }
}

closeButton.addEventListener("click", () => {
  void closeCurrentWindow();
});

async function initialize() {
  try {
    await loadScheduleData();
  } catch (error) {
    console.error("读取课程表数据失败", error);
  } finally {
    notifyPageReady();
    void fitWindowToContent();
  }
}

void initialize();
