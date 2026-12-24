// 课程表顶部导航条：日期时间、当天课程简称、当前课程详情和天气预留位。
import { notifyPageReady } from "../common/page-ready.js";
import { invoke } from "../common/tauri-api.js";
import { loadScheduleData } from "./schedule-store.js";
import { loadCurrentWeather } from "./weather-service.js";

const weekNames = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
const weekdayKeys = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

const timeElement = document.querySelector("#currentTime");
const dateElement = document.querySelector("#currentDate");
const courseStrip = document.querySelector("#courseStrip");
const detailPanel = document.querySelector("#courseDetail");
const detailName = document.querySelector("#detailName");
const detailStatus = document.querySelector("#detailStatus");
const detailTime = document.querySelector("#detailTime");
const detailCloseButton = document.querySelector("#detailCloseBtn");
const weatherText = document.querySelector("#weatherText");
const closeButton = document.querySelector("#closeScheduleBtn");

let courses = [];
let selectedCourseId = null;
let currentCourseId = null;
let pinnedByClick = false;
let dismissedCourseId = null;
let lastRenderDay = "";
let lastRenderMinute = -1;

function toMinutes(value) {
  if (typeof value !== "string") return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function formatTime(date) {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

function formatDate(date) {
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${weekNames[date.getDay()]}`;
}

function dayKey(date) {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function isCourseOnDay(course, date) {
  const weekdays = course.weekdays;
  if (!Array.isArray(weekdays) || weekdays.length === 0) return true;

  const jsDay = date.getDay();
  return (
    weekdays.includes(jsDay) ||
    weekdays.includes(weekdayKeys[jsDay]) ||
    weekdays.includes(weekNames[jsDay])
  );
}

function getTodayCourses(date) {
  const nowMinute = date.getHours() * 60 + date.getMinutes();

  return courses
    .filter((course) => isCourseOnDay(course, date))
    .map((course, index) => {
      const startMinute = toMinutes(course.start);
      const endMinute = toMinutes(course.end);
      return {
        id: String(course.id ?? `${course.start ?? ""}-${course.name ?? index}`),
        name: course.name || "未命名课程",
        shortName: course.shortName || course.short || course.name || "课",
        start: course.start || "--:--",
        end: course.end || "--:--",
        startMinute,
        endMinute,
        type: course.type === "break" ? "break" : "course",
        index,
      };
    })
    .filter((course) => course.startMinute !== null && course.endMinute !== null)
    .sort((a, b) => a.startMinute - b.startMinute || a.endMinute - b.endMinute);
}

function findCurrentCourse(list, minute) {
  return list.find(
    (course) => minute >= course.startMinute && minute < course.endMinute
  );
}

function getCourseStatus(course, nowMinute) {
  if (nowMinute >= course.startMinute && nowMinute < course.endMinute) {
    return course.type === "break" ? "休息中" : "正在进行";
  }
  if (nowMinute < course.startMinute) return "未开始";
  return "已结束";
}

function getCourseTimeText(course, nowMinute) {
  const range = `${course.start}–${course.end}`;

  if (nowMinute >= course.startMinute && nowMinute < course.endMinute) {
    const remaining = Math.max(1, course.endMinute - nowMinute);
    const endLabel = course.type === "break" ? "休息结束" : "下课";
    return `${range} · ${endLabel} ${course.end}，剩余 ${remaining} 分钟`;
  }

  if (nowMinute < course.startMinute) {
    const waiting = course.startMinute - nowMinute;
    return `${range} · ${waiting} 分钟后开始`;
  }

  return `${range} · 已结束`;
}

function fitWindowToContent() {
  const shell = document.querySelector(".schedule-shell");
  if (!shell) return;

  const width = Math.ceil(window.innerWidth || shell.getBoundingClientRect().width);
  const height = Math.ceil(shell.getBoundingClientRect().height);

  invoke("fit_schedule_window", { width, height }).catch(() => {
    // 浏览器调试环境没有 Tauri 窗口。
  });
}

function renderCourseStrip(list, now) {
  courseStrip.replaceChildren();

  if (!list.length) {
    const empty = document.createElement("span");
    empty.className = "course-empty";
    empty.textContent = "今天暂无课程";
    courseStrip.appendChild(empty);
    return;
  }

  const nowMinute = now.getHours() * 60 + now.getMinutes();
  const current = findCurrentCourse(list, nowMinute);

  list.forEach((course) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.id = course.id;
    button.className = [
      "course-chip",
      course.type === "break" ? "is-break" : "",
      current?.id === course.id ? "is-ongoing" : "",
      selectedCourseId === course.id ? "is-selected" : "",
    ]
      .filter(Boolean)
      .join(" ");
    button.textContent = course.shortName;
    button.title = `${course.name} ${course.start}–${course.end}`;
    button.addEventListener("click", () => {
      selectedCourseId = course.id;
      pinnedByClick = true;
      dismissedCourseId = null;
      renderCourses(new Date());
    });
    courseStrip.appendChild(button);
  });
}

function renderDetail(list, now) {
  const nowMinute = now.getHours() * 60 + now.getMinutes();
  const selected = list.find((course) => course.id === selectedCourseId);

  const hiddenByDismiss =
    selected && !pinnedByClick && dismissedCourseId === selected.id;

  if (!selected || hiddenByDismiss) {
    detailPanel.hidden = true;
    return;
  }

  detailPanel.hidden = false;
  detailName.textContent = selected.name;
  detailStatus.textContent = getCourseStatus(selected, nowMinute);
  detailStatus.classList.toggle("is-break", selected.type === "break");
  detailTime.textContent = getCourseTimeText(selected, nowMinute);
}

function renderCourses(now) {
  const list = getTodayCourses(now);
  const nowMinute = now.getHours() * 60 + now.getMinutes();
  const current = findCurrentCourse(list, nowMinute);

  if (current?.id !== currentCourseId) {
    currentCourseId = current?.id ?? null;
    if (current) {
      selectedCourseId = current.id;
      pinnedByClick = false;
      dismissedCourseId = null;
    } else if (!pinnedByClick) {
      selectedCourseId = null;
    }
  }

  if (selectedCourseId && !list.some((course) => course.id === selectedCourseId)) {
    selectedCourseId = currentCourseId;
    pinnedByClick = false;
  }

  renderCourseStrip(list, now);
  renderDetail(list, now);

  requestAnimationFrame(fitWindowToContent);
}

function tick() {
  const now = new Date();
  timeElement.textContent = formatTime(now);
  dateElement.textContent = formatDate(now);

  const today = dayKey(now);
  const minute = now.getHours() * 60 + now.getMinutes();

  if (today !== lastRenderDay || minute !== lastRenderMinute) {
    lastRenderDay = today;
    lastRenderMinute = minute;
    renderCourses(now);
  }
}

detailCloseButton.addEventListener("click", () => {
  if (selectedCourseId === currentCourseId) {
    dismissedCourseId = selectedCourseId;
  }
  selectedCourseId = null;
  pinnedByClick = false;
  renderCourses(new Date());
});

closeButton.addEventListener("click", () => {
  invoke("close_current_window").catch(() => window.close());
});

window.addEventListener("resize", fitWindowToContent);

async function initialize() {
  try {
    const data = await loadScheduleData();
    courses = Array.isArray(data.courses) ? data.courses : [];
  } catch (error) {
    console.error("读取课程表数据失败", error);
    courses = [];
  }

  try {
    const weather = await loadCurrentWeather();
    weatherText.textContent = weather.text || "天气待接入";
  } catch {
    weatherText.textContent = "天气待接入";
  }

  tick();
  window.setInterval(tick, 1000);
  notifyPageReady();
  requestAnimationFrame(fitWindowToContent);
}

void initialize();
