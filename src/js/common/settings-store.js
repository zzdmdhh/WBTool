// 应用设置的加载、校正、缓存、持久化和变更订阅。
import { invoke, listenTauriEvent } from "./tauri-api.js";

export const DEFAULT_SETTINGS = Object.freeze({
  desktopIconsEnabled: true,
  smartInfoEnabled: true,
  usbDetectionEnabled: true,
  sloganEnabled: true,
  sloganText: "",
  sloganFontSize: 24,
  sloganColor: "#111827",
  clockEnabled: true,
  clockFontSize: 36,
  clockColor: "#000000",
});

function normalizeFontSize(value, fallback) {
  const fontSize = Number(value);
  if (!Number.isFinite(fontSize)) return fallback;
  return Math.min(72, Math.max(12, Math.round(fontSize)));
}

function normalizeColor(value, fallback) {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value)
    ? value.toLowerCase()
    : fallback;
}

const STORAGE_KEY = "wbtool.settings";
let cachedSettings = { ...DEFAULT_SETTINGS };
let initialized = false;
const listeners = new Set();

function normalizeSettings(value = {}) {
  const merged = { ...DEFAULT_SETTINGS, ...value };

  merged.desktopIconsEnabled = Boolean(merged.desktopIconsEnabled);
  merged.smartInfoEnabled = Boolean(merged.smartInfoEnabled);
  merged.usbDetectionEnabled = Boolean(merged.usbDetectionEnabled);
  merged.sloganEnabled = Boolean(merged.sloganEnabled);
  merged.clockEnabled = Boolean(merged.clockEnabled);
  merged.sloganText =
    typeof merged.sloganText === "string" ? merged.sloganText.trim() : "";
  merged.sloganFontSize = normalizeFontSize(
    merged.sloganFontSize,
    DEFAULT_SETTINGS.sloganFontSize
  );
  merged.sloganColor = normalizeColor(
    merged.sloganColor,
    DEFAULT_SETTINGS.sloganColor
  );
  merged.clockFontSize = normalizeFontSize(
    merged.clockFontSize,
    DEFAULT_SETTINGS.clockFontSize
  );
  merged.clockColor = normalizeColor(
    merged.clockColor,
    DEFAULT_SETTINGS.clockColor
  );

  return merged;
}

function readBrowserSettings() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeSettings(JSON.parse(raw)) : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function writeBrowserSettings(settings) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // 浏览器存储不可用时仅保留当前内存配置。
  }
}

export async function loadSettings() {
  if (initialized) return { ...cachedSettings };

  try {
    const remote = await invoke("load_settings");
    cachedSettings = normalizeSettings(remote);
  } catch {
    cachedSettings = readBrowserSettings();
  }

  initialized = true;
  return { ...cachedSettings };
}

export function getSettings() {
  return { ...cachedSettings };
}

export async function saveSettings(patch = {}) {
  cachedSettings = normalizeSettings({ ...cachedSettings, ...patch });
  writeBrowserSettings(cachedSettings);

  try {
    const saved = await invoke("save_settings", { settings: cachedSettings });
    cachedSettings = normalizeSettings(saved);
  } catch {
    // 浏览器调试环境使用 localStorage 作为本地降级存储。
  }

  listeners.forEach((listener) => listener({ ...cachedSettings }));
  return { ...cachedSettings };
}

export function onSettingsChange(listener) {
  if (typeof listener !== "function") return () => {};

  listeners.add(listener);
  const unlistenTauri = listenTauriEvent("settings-changed", (payload) => {
    cachedSettings = normalizeSettings(payload);
    writeBrowserSettings(cachedSettings);
    listener({ ...cachedSettings });
  });

  return () => {
    listeners.delete(listener);
    unlistenTauri();
  };
}
