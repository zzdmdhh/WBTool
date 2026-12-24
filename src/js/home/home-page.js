// 主界面：真实桌面图标、模块入口、USB 端口提醒和设置联动。
import { exitApplication, invoke, openChildWindow } from "../common/tauri-api.js";
import {
  defaultUsbPortName,
  loadSettings,
  onSettingsChange,
  saveSettings,
} from "../common/settings-store.js";
import { UsbFileManager } from "./usb-file-manager.js";
import { escapeHtml } from "../common/html.js";

const openWhiteboardBtn = document.querySelector("#openWhiteboardBtn");
const openScheduleBtn = document.querySelector("#openScheduleBtn");
const openSettingsBtn = document.querySelector("#openSettingsBtn");
const exitProgramBtn = document.querySelector("#exitProgramBtn");

const desktopRegion = document.querySelector("#desktopRegion");
const desktopIconGrid = document.querySelector("#desktopIconGrid");
const smartInfoRegion = document.querySelector("#smartInfoRegion");
const usbRegion = document.querySelector("#usbRegion");
const sideColumn = document.querySelector("#sideColumn");
const usbContent = document.querySelector("#usbContent");

const usbPrompt = document.querySelector("#usbPrompt");
const usbPromptMessage = document.querySelector("#usbPromptMessage");
const usbPromptActions = document.querySelector("#usbPromptActions");

const USB_POLL_INTERVAL = 2000;

let currentSettings = null;
let usbTimer = null;
let usbDetectionSupported = true;
let knownDriveLetters = null;
let promptQueue = Promise.resolve();
let usbFileManager = null;

function desktopIconSvg(kind) {
  if (kind === "folder") {
    return `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"></path>
      </svg>
    `;
  }

  if (kind === "shortcut") {
    return `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M14 3h7v7"></path>
        <path d="M21 3 10 14"></path>
        <path d="M20 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5"></path>
      </svg>
    `;
  }

  if (kind === "virtual") {
    return `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="4" width="18" height="13" rx="2"></rect>
        <path d="M8 21h8M12 17v4"></path>
      </svg>
    `;
  }

  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"></path>
      <path d="M14 3v5h5"></path>
    </svg>
  `;
}

function desktopIconContent(item) {
  if (item.icon) {
    return `<img class="desktop-original-icon" src="${escapeHtml(item.icon)}" alt="" />`;
  }
  return desktopIconSvg(item.kind);
}

function renderDesktopItems(items) {
  if (!items.length) {
    desktopIconGrid.innerHTML = '<p class="desktop-empty">未读取到桌面图标。</p>';
    return;
  }

  desktopIconGrid.innerHTML = items
    .map((item) => {
      const name = escapeHtml(item.name);
      const target = escapeHtml(item.target);
      const kind = escapeHtml(item.kind);
      return `
        <button
          class="desktop-tile"
          type="button"
          data-kind="${kind}"
          data-target="${target}"
          title="${name}"
        >
          <span class="desktop-icon">${desktopIconContent(item)}</span>
          <span class="desktop-name">${name}</span>
        </button>
      `;
    })
    .join("");
}

async function loadDesktopItems() {
  try {
    const items = await invoke("list_desktop_items");
    renderDesktopItems(items);
  } catch (error) {
    desktopIconGrid.innerHTML = '<p class="desktop-empty">桌面内容读取失败。</p>';
    console.error("读取桌面图标失败", error);
  }
}

async function openDesktopItem(kind, target) {
  if (kind === "file" || kind === "folder") {
    window.alert("暂时不支持打开文件夹与文件");
    return;
  }

  try {
    await invoke("open_desktop_item", { kind, target });
  } catch (error) {
    const message = String(error || "打开失败");
    if (message.includes("暂时不支持")) {
      window.alert("暂时不支持打开文件夹与文件");
    } else {
      window.alert(message);
    }
  }
}

desktopIconGrid.addEventListener("dblclick", (event) => {
  const tile = event.target.closest(".desktop-tile");
  if (!tile) return;
  void openDesktopItem(tile.dataset.kind, tile.dataset.target);
});

desktopIconGrid.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  const tile = event.target.closest(".desktop-tile");
  if (!tile) return;
  event.preventDefault();
  void openDesktopItem(tile.dataset.kind, tile.dataset.target);
});

function applyHomeSettings(settings) {
  currentSettings = settings;
  desktopRegion.hidden = !settings.desktopIconsEnabled;
  smartInfoRegion.hidden = !settings.smartInfoEnabled;
  usbRegion.hidden = !settings.usbDetectionEnabled;
  sideColumn.hidden = !settings.smartInfoEnabled && !settings.usbDetectionEnabled;

  if (settings.desktopIconsEnabled) {
    void loadDesktopItems();
  }

  if (settings.usbDetectionEnabled) {
    void startUsbDetection();
  } else {
    stopUsbDetection();
    knownDriveLetters = null;
    ensureUsbFileManager().showMessage("U 盘检测已关闭。");
  }
}

function ensureUsbFileManager() {
  if (!usbFileManager) {
    usbFileManager = new UsbFileManager(usbContent, {
      requestDeleteConfirm: confirmUsbDelete,
    });
  }
  return usbFileManager;
}

function findPort(portId) {
  return currentSettings?.usbPorts.find((port) => port.id === portId) || null;
}

async function ensurePortConfigs(drives) {
  if (!currentSettings) return;

  const ports = [...currentSettings.usbPorts];
  let changed = false;

  drives.forEach((drive) => {
    const portId = drive.portId || "unknown";
    if (ports.some((port) => port.id === portId)) return;

    ports.push({
      id: portId,
      name:
        portId === "unknown"
          ? "未识别端口"
          : defaultUsbPortName(ports.filter((port) => port.id !== "unknown").length),
      rule: "unconfigured",
    });
    changed = true;
  });

  if (changed) {
    currentSettings = await saveSettings({ usbPorts: ports });
  }
}

function renderUsbDrives(drives) {
  ensureUsbFileManager().update(drives, findPort);
}

function closeUsbPrompt() {
  usbPrompt.hidden = true;
  usbPromptActions.innerHTML = "";
}

function showUsbPrompt({ title, message, actions }) {
  return new Promise((resolve) => {
    usbPrompt.querySelector("#usbPromptTitle").textContent = title;
    usbPromptMessage.textContent = message;
    usbPromptActions.innerHTML = "";

    actions.forEach((action) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = action.label;
      if (action.variant) button.className = action.variant;
      button.addEventListener("click", () => {
        closeUsbPrompt();
        resolve(action.value);
      });
      usbPromptActions.appendChild(button);
    });

    usbPrompt.hidden = false;
  });
}

function confirmUsbDelete(name) {
  return showUsbPrompt({
    title: "确认删除",
    message: `确定删除“${name}”吗？U 盘删除不会进入回收站，删除后无法恢复。`,
    actions: [
      { label: "取消", value: false },
      { label: "永久删除", variant: "danger", value: true },
    ],
  });
}

function enqueueUsbPrompt(drive, port) {
  promptQueue = promptQueue.then(async () => {
    const rule = port?.rule || "unconfigured";
    if (rule !== "unconfigured") return;

    const portName = port?.name || "USB 端口";
    const choice = await showUsbPrompt({
      title: "USB 端口尚未配置",
      message: `该USB端口尚未配置规则，请选择${portName}的使用规则。`,
      actions: [
        { label: "设为允许", variant: "primary", value: "allowed" },
        { label: "设为禁止", variant: "danger", value: "blocked" },
        { label: "暂不处理", value: "later" },
      ],
    });

    if (choice !== "allowed" && choice !== "blocked") return;

    const ports = currentSettings.usbPorts.map((item) =>
      item.id === port.id ? { ...item, rule: choice } : item
    );
    currentSettings = await saveSettings({ usbPorts: ports });
    renderUsbDrives(await invoke("list_removable_drives"));
  });
}

async function detectUsbDrives() {
  if (!usbDetectionSupported || !currentSettings) return;

  try {
    const drives = await invoke("list_removable_drives");
    await ensurePortConfigs(drives);
    renderUsbDrives(drives);

    const currentLetters = new Set(drives.map((drive) => drive.letter));

    if (knownDriveLetters === null) {
      knownDriveLetters = currentLetters;
      return;
    }

    for (const drive of drives) {
      if (!knownDriveLetters.has(drive.letter)) {
        const portId = drive.portId || "unknown";
        const port = findPort(portId);
        enqueueUsbPrompt(drive, port);
      }
    }

    knownDriveLetters = currentLetters;
  } catch (error) {
    usbDetectionSupported = false;
    stopUsbDetection();
    ensureUsbFileManager().showMessage("当前运行环境不支持 U 盘检测。");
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
      usbPorts: [],
    });
  }
}

void initialize();
