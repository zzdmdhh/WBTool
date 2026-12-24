// 主界面：模块入口、设置入口、退出程序、自适应区域和 U 盘检测。
import { exitApplication, invoke, openChildWindow } from "../common/tauri-api.js";
import { loadSettings, onSettingsChange } from "../common/settings-store.js";

const openWhiteboardBtn = document.querySelector("#openWhiteboardBtn");
const openScheduleBtn = document.querySelector("#openScheduleBtn");
const openSettingsBtn = document.querySelector("#openSettingsBtn");
const exitProgramBtn = document.querySelector("#exitProgramBtn");

const desktopRegion = document.querySelector("#desktopRegion");
const smartInfoRegion = document.querySelector("#smartInfoRegion");
const usbRegion = document.querySelector("#usbRegion");
const sideColumn = document.querySelector("#sideColumn");
const usbContent = document.querySelector("#usbContent");

const USB_POLL_INTERVAL = 2000;

let usbTimer = null;
let usbSignature = "";
let usbDetectionSupported = true;

function applyHomeSettings(settings) {
  desktopRegion.hidden = !settings.desktopIconsEnabled;
  smartInfoRegion.hidden = !settings.smartInfoEnabled;
  usbRegion.hidden = !settings.usbDetectionEnabled;

  // 右侧两块区域都关闭时，整列释放，桌面图标区自动占满剩余空间。
  sideColumn.hidden = !settings.smartInfoEnabled && !settings.usbDetectionEnabled;

  if (settings.usbDetectionEnabled) {
    void startUsbDetection();
  } else {
    stopUsbDetection();
    usbSignature = "";
    usbContent.innerHTML = "";
  }
}

function renderUsbDrives(drives) {
  if (!drives.length) {
    usbContent.innerHTML = '<p class="usb-empty">未检测到 U 盘。</p>';
    return;
  }

  const items = drives
    .map((drive) => {
      const label = drive.label ? escapeHtml(drive.label) : "可移动磁盘";
      const letter = escapeHtml(drive.letter);
      return `
        <div class="usb-item">
          <span class="usb-drive-letter">${letter}</span>
          <span>${label}</span>
        </div>
      `;
    })
    .join("");

  usbContent.innerHTML = `<div class="usb-list">${items}</div>`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function detectUsbDrives() {
  if (!usbDetectionSupported) return;

  try {
    const drives = await invoke("list_removable_drives");
    const signature = JSON.stringify(drives);

    if (signature !== usbSignature) {
      usbSignature = signature;
      renderUsbDrives(drives);
    }
  } catch (error) {
    usbDetectionSupported = false;
    stopUsbDetection();
    usbContent.innerHTML = '<p class="usb-empty">当前运行环境不支持 U 盘检测。</p>';
    console.error("U 盘检测失败", error);
  }
}

async function startUsbDetection() {
  if (usbTimer || !usbDetectionSupported) return;

  await detectUsbDrives();
  usbTimer = window.setInterval(() => {
    void detectUsbDrives();
  }, USB_POLL_INTERVAL);
}

function stopUsbDetection() {
  if (usbTimer) {
    window.clearInterval(usbTimer);
    usbTimer = null;
  }
}

openWhiteboardBtn.addEventListener("click", async () => {
  try {
    await openChildWindow("whiteboard");
  } catch (error) {
    console.error("打开白板失败", error);
    window.alert(error);
  }
});

openScheduleBtn.addEventListener("click", async () => {
  try {
    await openChildWindow("schedule");
  } catch (error) {
    console.error("打开课程表失败", error);
    window.alert(error);
  }
});

openSettingsBtn.addEventListener("click", async () => {
  try {
    await openChildWindow("settings", "general");
  } catch (error) {
    console.error("打开设置失败", error);
    window.alert(error);
  }
});

exitProgramBtn.addEventListener("click", async () => {
  try {
    await exitApplication();
  } catch (error) {
    console.error("退出程序失败", error);
  }
});

onSettingsChange((settings) => {
  applyHomeSettings(settings);
});

async function initialize() {
  try {
    const settings = await loadSettings();
    applyHomeSettings(settings);
  } catch (error) {
    console.error("读取主界面设置失败", error);
    applyHomeSettings({
      desktopIconsEnabled: true,
      smartInfoEnabled: true,
      usbDetectionEnabled: true,
    });
  }
}

void initialize();
