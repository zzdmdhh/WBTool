// 设置窗口：标签切换、配置编辑、关于子页导航和外部链接打开。
import { notifyPageReady } from "../common/page-ready.js";
import { invoke, listenTauriEvent } from "../common/tauri-api.js";
import { loadSettings, saveSettings } from "../common/settings-store.js";

const tabs = document.querySelectorAll(".settings-tab");
const panels = document.querySelectorAll(".settings-panel");
const aboutTabs = document.querySelectorAll(".about-tab");
const aboutPanels = document.querySelectorAll(".about-content");

const githubButton = document.querySelector("#githubLinkBtn");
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
const saveState = document.querySelector("#saveState");
const DEFAULT_PANEL = "panel-general";

let saveStateTimer = null;
let settingsSaveTimer = null;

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

function activateAboutSection(sectionId = "about-wb") {
  const validId = document.getElementById(sectionId) ? sectionId : "about-wb";

  aboutTabs.forEach((tab) => {
    const active = tab.dataset.aboutTarget === validId;
    tab.classList.toggle("is-active", active);
  });

  aboutPanels.forEach((panel) => {
    const active = panel.id === validId;
    panel.classList.toggle("is-active", active);
    panel.hidden = !active;
  });
}

function navigate(target) {
  if (!target) return;

  const [tabName, section] = String(target).split(":");
  const tabId = `panel-${tabName}`;

  if (document.getElementById(tabId)) {
    activateTab(tabId);
  }

  if (tabName === "about") {
    activateAboutSection(section ? `about-${section}` : "about-wb");
  }
}

function showSavedState(text = "保存成功") {
  if (!saveState) return;

  saveState.textContent = text;
  window.clearTimeout(saveStateTimer);
  saveStateTimer = window.setTimeout(() => {
    saveState.textContent = "";
  }, 1800);
}

function updateControlStates() {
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
  sloganEnabled.checked = settings.sloganEnabled;
  sloganTextInput.value = settings.sloganText;
  sloganFontSizeInput.value = String(settings.sloganFontSize);
  sloganFontSizeValue.textContent = String(settings.sloganFontSize);
  sloganColorInput.value = settings.sloganColor;

  clockEnabled.checked = settings.clockEnabled;
  clockFontSizeInput.value = String(settings.clockFontSize);
  clockFontSizeValue.textContent = String(settings.clockFontSize);
  clockColorInput.value = settings.clockColor;

  updateControlStates();
}

function collectSettings() {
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

async function persistSettings() {
  try {
    const saved = await saveSettings(collectSettings());
    fillForm(saved);
    showSavedState();
  } catch (error) {
    console.error("保存设置失败", error);
    if (saveState) saveState.textContent = "保存失败";
  }
}

function scheduleSettingsSave() {
  window.clearTimeout(settingsSaveTimer);
  settingsSaveTimer = window.setTimeout(() => {
    void persistSettings();
  }, 300);
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => activateTab(tab.dataset.target));
});

aboutTabs.forEach((tab) => {
  tab.addEventListener("click", () => activateAboutSection(tab.dataset.aboutTarget));
});

sloganEnabled.addEventListener("change", () => {
  updateControlStates();
  void persistSettings();
});

clockEnabled.addEventListener("change", () => {
  updateControlStates();
  void persistSettings();
});

sloganTextInput.addEventListener("input", scheduleSettingsSave);
sloganTextInput.addEventListener("change", () => {
  window.clearTimeout(settingsSaveTimer);
  void persistSettings();
});

sloganFontSizeInput.addEventListener("input", () => {
  sloganFontSizeValue.textContent = sloganFontSizeInput.value;
  scheduleSettingsSave();
});
sloganFontSizeInput.addEventListener("change", () => void persistSettings());
sloganColorInput.addEventListener("input", scheduleSettingsSave);
sloganColorInput.addEventListener("change", () => void persistSettings());

clockFontSizeInput.addEventListener("input", () => {
  clockFontSizeValue.textContent = clockFontSizeInput.value;
  scheduleSettingsSave();
});
clockFontSizeInput.addEventListener("change", () => void persistSettings());
clockColorInput.addEventListener("input", scheduleSettingsSave);
clockColorInput.addEventListener("change", () => void persistSettings());

githubButton?.addEventListener("click", () => {
  invoke("open_external_link", {
    url: "https://github.com/zzdmdhh/WBTool",
  }).catch((error) => {
    console.error("打开 GitHub 失败", error);
  });
});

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
