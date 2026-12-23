// 主调度窗口：绑定各模块入口和程序退出操作。
import { notifyPageReady } from "../common/page-ready.js";
import { exitApplication, openChildWindow } from "../common/tauri-api.js";

const whiteboardButton = document.querySelector("#openWhiteboardBtn");
const settingsButton = document.querySelector("#openSettingsBtn");
const exitButton = document.querySelector("#exitProgramBtn");

whiteboardButton?.addEventListener("click", () => {
  openChildWindow("whiteboard").catch((error) => {
    console.error("打开白板失败", error);
  });
});

settingsButton?.addEventListener("click", () => {
  openChildWindow("settings", "general").catch((error) => {
    console.error("打开设置失败", error);
  });
});

exitButton?.addEventListener("click", () => {
  void exitApplication();
});

notifyPageReady();
