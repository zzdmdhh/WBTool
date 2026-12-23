// 课程表 JSON 数据读写封装；数据文件由 Rust 端保存在应用数据目录。
import { invoke } from "../common/tauri-api.js";

export function normalizeScheduleData(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { version: 1, courses: [] };
  }

  return {
    ...data,
    version: 1,
    courses: Array.isArray(data.courses) ? data.courses : [],
  };
}

export async function loadScheduleData() {
  const data = await invoke("load_schedule_data");
  return normalizeScheduleData(data);
}

export async function saveScheduleData(data) {
  const normalized = normalizeScheduleData(data);
  await invoke("save_schedule_data", { data: normalized });
  return normalized;
}
