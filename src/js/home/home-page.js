// 主调度窗口：绑定白板、课程表、设置和关于入口。
import { notifyPageReady } from "../common/page-ready.js";
import { openChildWindow } from "../common/tauri-api.js";

const whiteboardButton = document.querySelector("#openWhiteboardBtn");
const scheduleButton = document.querySelector("#openScheduleBtn");
const settingsButton = document.querySelector("#openSettingsBtn");
const aboutButton = document.querySelector("#openAboutBtn");

whiteboardButton?.addEventListener("click", () => {
  openChildWindow("whiteboard").catch((error) => {
    console.error("打开白板失败", error);
  });
});

scheduleButton?.addEventListener("click", () => {
  openChildWindow("schedule").catch((error) => {
    console.error("打开课程表失败", error);
  });
});

settingsButton?.addEventListener("click", () => {
  openChildWindow("settings", "general").catch((error) => {
    console.error("打开设置失败", error);
  });
});

aboutButton?.addEventListener("click", () => {
  openChildWindow("settings", "about").catch((error) => {
    console.error("打开关于页面失败", error);
  });
});

notifyPageReady();
