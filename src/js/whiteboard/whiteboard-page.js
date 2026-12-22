// 白板窗口入口：组装画布、时钟、标语、工具栏和设置同步。
import { Whiteboard } from "./whiteboard.js";
import { startClock } from "./clock.js";
import { initSlogan } from "./slogan.js";
import { initToolbar } from "./toolbar.js";
import { notifyPageReady } from "../common/page-ready.js";
import { loadSettings, onSettingsChange } from "../common/settings-store.js";

const board = new Whiteboard(document.querySelector("#board"));

startClock(
  document.querySelector("#clockDate"),
  document.querySelector("#clockTime"),
);

const sloganApi = initSlogan({
  card: document.querySelector("#sloganCard"),
  text: document.querySelector("#sloganText"),
});

initToolbar(board);

function applySettings(settings) {
  sloganApi.setText(settings.sloganText);
  sloganApi.setVisible(settings.sloganEnabled);

  const clockCard = document.querySelector("#clockCard");
  if (clockCard) clockCard.hidden = !settings.clockEnabled;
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
