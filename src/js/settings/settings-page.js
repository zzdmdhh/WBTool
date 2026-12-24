// 设置窗口：标签切换、主界面开关、白板表单保存和设置导航事件。
import { notifyPageReady } from "../common/page-ready.js";
import { invoke, listenTauriEvent } from "../common/tauri-api.js";
import { loadSettings, saveSettings } from "../common/settings-store.js";

const tabs = document.querySelectorAll(".settings-tab");
const panels = document.querySelectorAll(".settings-panel");

const homeSaveState = document.querySelector("#homeSaveState");
const desktopIconsEnabled = document.querySelector("#desktopIconsEnabled");
const smartInfoEnabled = document.querySelector("#smartInfoEnabled");
const usbDetectionEnabled = document.querySelector("#usbDetectionEnabled");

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

let whiteboardSaveTimer = null;
let homeSaveTimer = null;
let homeStateTimer = null;
let whiteboardStateTimer = null;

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

function showSaveState(element, text = "保存成功", timerHolder = { id: null }) {
  if (!element) return;

  element.textContent = text;
  window.clearTimeout(timerHolder.id);
  timerHolder.id = window.setTimeout(() => {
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
    showSaveState(homeSaveState, "保存成功", {
      set id(value) {
        homeStateTimer = value;
      },
      get id() {
        return homeStateTimer;
      },
    });
  } catch (error) {
    console.error("保存主界面设置失败", error);
    if (homeSaveState) homeSaveState.textContent = "保存失败";
  }
}

async function persistWhiteboardSettings() {
  try {
    const saved = await saveSettings(collectWhiteboardSettings());
    fillForm(saved);
    showSaveState(whiteboardSaveState, "保存成功", {
      set id(value) {
        whiteboardStateTimer = value;
      },
      get id() {
        return whiteboardStateTimer;
      },
    });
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

tabs.forEach((tab) => {
  tab.addEventListener("click", () => activateTab(tab.dataset.target));
});

[desktopIconsEnabled, smartInfoEnabled, usbDetectionEnabled].forEach((input) => {
  input.addEventListener("change", () => void persistHomeSettings());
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
