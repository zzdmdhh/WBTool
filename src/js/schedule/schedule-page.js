// 课程表原型入口：当前只初始化本地 JSON 数据文件并展示静态原型。
import { notifyPageReady } from "../common/page-ready.js";
import { loadScheduleData } from "./schedule-store.js";

async function initialize() {
  try {
    await loadScheduleData();
  } catch (error) {
    console.error("读取课程表数据失败", error);
  } finally {
    notifyPageReady();
  }
}

void initialize();
