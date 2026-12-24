// 设置窗口：标签切换、分页重置、主界面开关、USB 规则和白板表单保存。
import { notifyPageReady } from "../common/page-ready.js";
import { invoke, listenTauriEvent } from "../common/tauri-api.js";
import {
  DEFAULT_SETTINGS,
  defaultUsbPortName,
  loadSettings,
  saveSettings,
} from "../common/settings-store.js";
import { escapeHtml } from "../common/html.js";

const tabs = document.querySelectorAll(".settings-tab");
const panels = document.querySelectorAll(".settings-panel");
const githubButton = document.querySelector("#githubLinkBtn");
const resetButtons = document.querySelectorAll("[data-reset-panel]");

const homeSaveState = document.querySelector("#homeSaveState");
const desktopIconsEnabled = document.querySelector("#desktopIconsEnabled");
const smartInfoEnabled = document.querySelector("#smartInfoEnabled");
const usbDetectionEnabled = document.querySelector("#usbDetectionEnabled");
const usbPortList = document.querySelector("#usbPortList");
const usbSaveState = document.querySelector("#usbSaveState");

const sloganEnabled = document.querySelector("#sloganEnabled");
const sloganTextRow = document.querySelector("#sloganTextRow");
const sloganStyleRow = document.querySelector("#sloganStyleRow");
const sloganTextInput = document.querySelector("#sloganText");
const sloganFontSizeInput = document.querySelector("#sloganFontSize");
const sloganFontSizeValue = document.querySelector("#sloganFontSizeValue");
const sloganColorInput = document.querySelector("#sloganColor");
const clockEnabled = document.querySelector("#clockEnabled");
const clockStyleRow = document.querySelector("#clockStyleRow");
const clockFontSizeInput = document.querySelector("#clockFontSize");
const clockFontSizeValue = document.querySelector("#clockFontSizeValue");
const clockColorInput = document.querySelector("#clockColor");
const whiteboardSaveState = document.querySelector("#saveState");
const DEFAULT_PANEL = "panel-general";

const RESET_FIELDS = {
  home: [
    "desktopIconsEnabled",
    "smartInfoEnabled",
    "usbDetectionEnabled",
    "usbPorts",
  ],
  whiteboard: [
    "sloganEnabled",
    "sloganText",
    "sloganFontSize",
    "sloganColor",
    "clockEnabled",
    "clockFontSize",
    "clockColor",
  ],
};

let whiteboardSaveTimer = null;
let homeSaveTimer = null;
let homeStateTimer = null;
let whiteboardStateTimer = null;
let usbStateTimer = null;
let usbPollTimer = null;
let currentSettings = null;
let activeDrives = [];
let usbRenderSignature = "";

function showUsbSaveState(text = "保存成功") {
  if (!usbSaveState) return;
  usbSaveState.textContent = text;
  window.clearTimeout(usbStateTimer);
  usbStateTimer = window.setTimeout(() => {
    usbSaveState.textContent = "";
  }, 1800);
}

function renderUsbPorts(force = false) {
  if (!usbPortList || !currentSettings) return;

  const ports = currentSettings.usbPorts;
  const activePortIds = new Set(
    activeDrives.map((drive) => drive.portId || "unknown")
  );
  const signature = JSON.stringify({
    ports,
    activePortIds: [...activePortIds].sort(),
  });

  if (!force && signature === usbRenderSignature) return;
  usbRenderSignature = signature;

  if (!ports.length) {
    usbPortList.innerHTML =
      '<p class="usb-port-empty">尚未识别到 USB 端口，插入 U 盘后将自动登记。</p>';
    return;
  }

  usbPortList.innerHTML = ports
    .map((port) => {
      const active = activePortIds.has(port.id);
      const safeId = escapeHtml(port.id);
      const safeName = escapeHtml(port.name);
      return `
        <div class="usb-port-row" data-id="${safeId}">
          <div>
            <input
              class="usb-name-input"
              type="text"
              maxlength="32"
              value="${safeName}"
              data-field="name"
              aria-label="端口名称"
            />
            <div class="usb-port-id" title="${safeId}">${safeId}</div>
          </div>
          <select class="usb-rule-select" data-field="rule" aria-label="端口规则">
            <option value="allowed"${port.rule === "allowed" ? " selected" : ""}>允许使用</option>
            <option value="blocked"${port.rule === "blocked" ? " selected" : ""}>禁止使用</option>
            <option value="unconfigured"${port.rule === "unconfigured" ? " selected" : ""}>未配置</option>
          </select>
          <span class="usb-active-dot${active ? "" : " is-idle"}">
            ${active ? "U 盘已接入" : "当前空闲"}
          </span>
        </div>
      `;
    })
    .join("");
}

async function persistUsbPorts(nextPorts) {
  try {
    currentSettings = await saveSettings({ usbPorts: nextPorts });
    renderUsbPorts();
    showUsbSaveState();
  } catch (error) {
    console.error("保存 USB 端口设置失败", error);
    showUsbSaveState("保存失败");
  }
}

async function ensureUsbPortsFromDrives(drives) {
  if (!currentSettings) return;

  const ports = [...currentSettings.usbPorts];
  let changed = false;

  drives.forEach((drive) => {
    const id = drive.portId || "unknown";
    if (ports.some((port) => port.id === id)) return;

    const numberedCount = ports.filter((port) => port.id !== "unknown").length;
    ports.push({
      id,
      name: id === "unknown" ? "未识别端口" : defaultUsbPortName(numberedCount),
      rule: "unconfigured",
    });
    changed = true;
  });

  if (changed) {
    currentSettings = await saveSettings({ usbPorts: ports });
  }
}

async function pollUsbDrives() {
  if (!currentSettings?.usbDetectionEnabled) return;

  try {
    const drives = await invoke("list_removable_drives");
    await ensureUsbPortsFromDrives(drives);
    activeDrives = drives;
    renderUsbPorts();
  } catch {
    // 设置页不重复弹出设备检测错误。
  }
}

function startUsbPolling() {
  if (usbPollTimer) return;
  void pollUsbDrives();
  usbPollTimer = window.setInterval(() => void pollUsbDrives(), 2000);
}

function stopUsbPolling() {
  if (usbPollTimer) {
    window.clearInterval(usbPollTimer);
    usbPollTimer = null;
  }
}

function activateTab(targetId) {
  tabs.forEach((tab) => {
    const active = tab.dataset.target === targetId;
    tab.classList.toggle("is-active", active);
  });

  panels.forEach((panel) => {
    const active = panel.id === targetId;
    panel.classList.toggle("is-active", active);
    panel.hidden = !active;
  });
}

function navigate(target) {
  if (!target) return;

  const tabName = String(target).split(":")[0];
  const tabId = `panel-${tabName}`;

  if (document.getElementById(tabId)) {
    activateTab(tabId);
  }
}

function showSaveState(element, text = "保存成功") {
  if (!element) return null;

  element.textContent = text;
  return window.setTimeout(() => {
    element.textContent = "";
  }, 1800);
}

function updateWhiteboardControlStates() {
  const sloganEnabledValue = sloganEnabled.checked;
  const clockEnabledValue = clockEnabled.checked;

  if (sloganTextRow) sloganTextRow.hidden = !sloganEnabledValue;
  if (sloganStyleRow) sloganStyleRow.hidden = !sloganEnabledValue;

  if (clockStyleRow) {
    clockStyleRow.classList.toggle("is-disabled", !clockEnabledValue);
    clockFontSizeInput.disabled = !clockEnabledValue;
    clockColorInput.disabled = !clockEnabledValue;
  }
}

function fillForm(settings) {
  currentSettings = settings;
  desktopIconsEnabled.checked = settings.desktopIconsEnabled;
  smartInfoEnabled.checked = settings.smartInfoEnabled;
  usbDetectionEnabled.checked = settings.usbDetectionEnabled;

  sloganEnabled.checked = settings.sloganEnabled;
  sloganTextInput.value = settings.sloganText;
  sloganFontSizeInput.value = String(settings.sloganFontSize);
  sloganFontSizeValue.textContent = String(settings.sloganFontSize);
  sloganColorInput.value = settings.sloganColor;

  clockEnabled.checked = settings.clockEnabled;
  clockFontSizeInput.value = String(settings.clockFontSize);
  clockFontSizeValue.textContent = String(settings.clockFontSize);
  clockColorInput.value = settings.clockColor;

  updateWhiteboardControlStates();
  renderUsbPorts();

  if (settings.usbDetectionEnabled) {
    startUsbPolling();
  } else {
    stopUsbPolling();
  }
}

function collectHomeSettings() {
  return {
    desktopIconsEnabled: desktopIconsEnabled.checked,
    smartInfoEnabled: smartInfoEnabled.checked,
    usbDetectionEnabled: usbDetectionEnabled.checked,
  };
}

function collectWhiteboardSettings() {
  return {
    sloganEnabled: sloganEnabled.checked,
    sloganText: sloganTextInput.value,
    sloganFontSize: Number(sloganFontSizeInput.value),
    sloganColor: sloganColorInput.value,
    clockEnabled: clockEnabled.checked,
    clockFontSize: Number(clockFontSizeInput.value),
    clockColor: clockColorInput.value,
  };
}

async function persistHomeSettings() {
  try {
    const saved = await saveSettings(collectHomeSettings());
    fillForm(saved);
    window.clearTimeout(homeStateTimer);
    homeStateTimer = showSaveState(homeSaveState);
  } catch (error) {
    console.error("保存主界面设置失败", error);
    if (homeSaveState) homeSaveState.textContent = "保存失败";
  }
}

async function persistWhiteboardSettings() {
  try {
    const saved = await saveSettings(collectWhiteboardSettings());
    fillForm(saved);
    window.clearTimeout(whiteboardStateTimer);
    whiteboardStateTimer = showSaveState(whiteboardSaveState);
  } catch (error) {
    console.error("保存白板设置失败", error);
    if (whiteboardSaveState) whiteboardSaveState.textContent = "保存失败";
  }
}

function scheduleWhiteboardSave() {
  window.clearTimeout(whiteboardSaveTimer);
  whiteboardSaveTimer = window.setTimeout(() => {
    void persistWhiteboardSettings();
  }, 300);
}

function resetPatch(panelName) {
  const fields = RESET_FIELDS[panelName];
  if (!fields) return null;

  return Object.fromEntries(
    fields.map((field) => [field, DEFAULT_SETTINGS[field]])
  );
}

async function resetPanel(panelName, button) {
  const patch = resetPatch(panelName);
  if (!patch) return;

  const panelLabel = panelName === "home" ? "主界面" : "白板";
  const confirmed = window.confirm(`确定将${panelLabel}设置恢复为默认值吗？`);
  if (!confirmed) return;

  button.disabled = true;
  try {
    const saved = await saveSettings(patch);
    fillForm(saved);

    if (panelName === "home") {
      window.clearTimeout(homeStateTimer);
      homeStateTimer = showSaveState(homeSaveState, "已恢复默认设置");
    } else {
      window.clearTimeout(whiteboardStateTimer);
      whiteboardStateTimer = showSaveState(whiteboardSaveState, "已恢复默认设置");
    }
  } catch (error) {
    console.error(`重置${panelLabel}设置失败`, error);
    window.alert("重置失败，请稍后重试。");
  } finally {
    button.disabled = false;
  }
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => activateTab(tab.dataset.target));
});

resetButtons.forEach((button) => {
  button.addEventListener("click", () => {
    void resetPanel(button.dataset.resetPanel, button);
  });
});

githubButton?.addEventListener("click", () => {
  invoke("open_external_link", {
    url: "https://github.com/zzdmdhh/WBTool",
  }).catch((error) => {
    console.error("打开 GitHub 失败", error);
  });
});

[desktopIconsEnabled, smartInfoEnabled, usbDetectionEnabled].forEach((input) => {
  input.addEventListener("change", () => void persistHomeSettings());
});

usbPortList.addEventListener("change", (event) => {
  const row = event.target.closest(".usb-port-row");
  const field = event.target.dataset.field;
  if (!row || !field || !currentSettings) return;

  const id = row.dataset.id;
  const value = event.target.value;
  const ports = currentSettings.usbPorts.map((port) => {
    if (port.id !== id) return port;
    if (field === "name") {
      return { ...port, name: value.trim() || port.name };
    }
    return { ...port, rule: value };
  });

  void persistUsbPorts(ports);
});

usbPortList.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && event.target.dataset.field === "name") {
    event.target.blur();
  }
});

sloganEnabled.addEventListener("change", () => {
  updateWhiteboardControlStates();
  void persistWhiteboardSettings();
});

clockEnabled.addEventListener("change", () => {
  updateWhiteboardControlStates();
  void persistWhiteboardSettings();
});

sloganTextInput.addEventListener("input", scheduleWhiteboardSave);
sloganTextInput.addEventListener("change", () => {
  window.clearTimeout(whiteboardSaveTimer);
  void persistWhiteboardSettings();
});

sloganFontSizeInput.addEventListener("input", () => {
  sloganFontSizeValue.textContent = sloganFontSizeInput.value;
  scheduleWhiteboardSave();
});
sloganFontSizeInput.addEventListener("change", () => void persistWhiteboardSettings());
sloganColorInput.addEventListener("input", scheduleWhiteboardSave);
sloganColorInput.addEventListener("change", () => void persistWhiteboardSettings());

clockFontSizeInput.addEventListener("input", () => {
  clockFontSizeValue.textContent = clockFontSizeInput.value;
  scheduleWhiteboardSave();
});
clockFontSizeInput.addEventListener("change", () => void persistWhiteboardSettings());
clockColorInput.addEventListener("input", scheduleWhiteboardSave);
clockColorInput.addEventListener("change", () => void persistWhiteboardSettings());

listenTauriEvent("settings:navigate", (target) => navigate(target));

async function initialize() {
  try {
    const settings = await loadSettings();
    fillForm(settings);
  } catch (error) {
    console.error("读取设置失败", error);
  }

  let hasIntent = false;

  try {
    const intent = await invoke("consume_settings_intent");
    if (intent) {
      hasIntent = true;
      navigate(intent);
    }
  } catch {
    // 浏览器调试环境没有桌面端启动参数。
  }

  if (!hasIntent) {
    activateTab(DEFAULT_PANEL);
  }

  notifyPageReady();
}

void initialize();
