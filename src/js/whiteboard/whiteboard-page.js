// 白板窗口入口：组装画布、时钟、标语、工具栏和设置同步。
import { Whiteboard } from "./whiteboard.js";
import { startClock } from "./clock.js";
import { initSlogan } from "./slogan.js";
import { initToolbar } from "./toolbar.js";
import { notifyPageReady } from "../common/page-ready.js";
import { loadSettings, onSettingsChange } from "../common/settings-store.js";

const board = new Whiteboard(document.querySelector("#board"));

const clockDateElement = document.querySelector("#clockDate");
const clockTimeElement = document.querySelector("#clockTime");
const sloganTextElement = document.querySelector("#sloganText");

startClock(clockDateElement, clockTimeElement);

const sloganApi = initSlogan({
  card: document.querySelector("#sloganCard"),
  text: sloganTextElement,
});

initToolbar(board);

function applyClockStyle(element, fontSize, color) {
  if (!element) return;
  element.style.fontSize = `${fontSize}px`;
  element.style.color = color;
}

function applySettings(settings) {
  sloganApi.setText(settings.sloganText);
  sloganApi.setVisible(settings.sloganEnabled);
  sloganApi.setStyle({
    fontSize: settings.sloganFontSize,
    color: settings.sloganColor,
  });

  const clockCard = document.querySelector("#clockCard");
  if (clockCard) clockCard.hidden = !settings.clockEnabled;

  applyClockStyle(clockDateElement, settings.clockFontSize, settings.clockColor);
  applyClockStyle(clockTimeElement, settings.clockFontSize, settings.clockColor);
}

onSettingsChange(applySettings);

async function initialize() {
  try {
    const settings = await loadSettings();
    applySettings(settings);
  } catch (error) {
    console.error("读取白板设置失败", error);
  } finally {
    notifyPageReady();
  }
}

void initialize();
