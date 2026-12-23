// .wbwb 白板工程文件的序列化、校验、保存和读取。
import { hasTauri, invoke } from "../common/tauri-api.js";
import { MAX_PAGE_COUNT } from "./whiteboard.js";

const PROJECT_FORMAT = "wbwb";
const PROJECT_VERSION = 1;
const PROJECT_NAME_PREFIX = "WBT_Project";

function timestamp() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");

  return [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds()),
  ].join("-");
}

export function defaultProjectName() {
  return `${PROJECT_NAME_PREFIX}_${timestamp()}`;
}

export function serializeProject(board) {
  return JSON.stringify(
    {
      app: "WBTool",
      format: PROJECT_FORMAT,
      version: PROJECT_VERSION,
      exportedAt: new Date().toISOString(),
      pageCount: board.pageCount,
      pages: board.getSerializablePages(),
    },
    null,
    2
  );
}

export async function saveProjectFile(board) {
  if (!hasTauri()) {
    throw new Error("浏览器环境暂不支持保存 .wbwb 工程文件");
  }

  const filePath = await invoke("choose_wbwb_save_path", {
    defaultName: defaultProjectName(),
  });

  if (!filePath) return { cancelled: true };

  const content = serializeProject(board);
  const bytes = Array.from(new TextEncoder().encode(content));

  await invoke("write_binary_file", { path: filePath, bytes });
  board.markProjectSaved();

  return { cancelled: false, filePath };
}

function normalizePoint(point) {
  if (!point || typeof point !== "object") return null;

  const x = Number(point.x);
  const y = Number(point.y);

  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y };
}

function normalizeStroke(stroke) {
  if (!stroke || typeof stroke !== "object" || !Array.isArray(stroke.points)) {
    throw new Error("工程文件中存在无效笔画");
  }

  const width = Number(stroke.width);
  if (!Number.isFinite(width) || width <= 0 || width > 10000) {
    throw new Error("工程文件中存在无效笔画粗细");
  }

  if (typeof stroke.color !== "string" || !stroke.color.trim()) {
    throw new Error("工程文件中存在无效笔画颜色");
  }

  const points = stroke.points.map(normalizePoint);
  if (points.length === 0 || points.some((point) => point === null)) {
    throw new Error("工程文件中存在无效笔画坐标");
  }

  return {
    tool: stroke.tool === "eraser" ? "eraser" : "pen",
    color: stroke.color,
    width,
    points,
  };
}

export function parseProjectFile(content) {
  let data;

  try {
    data = JSON.parse(content);
  } catch {
    throw new Error("工程文件不是有效的 JSON 文件");
  }

  if (!data || typeof data !== "object") {
    throw new Error("工程文件内容无效");
  }

  if (data.format !== PROJECT_FORMAT || data.version !== PROJECT_VERSION) {
    throw new Error("工程文件格式或版本不受支持");
  }

  if (!Array.isArray(data.pages)) {
    throw new Error("工程文件缺少页面数据");
  }

  if (data.pages.length === 0 || data.pages.length > MAX_PAGE_COUNT) {
    throw new Error(`工程文件页数必须在 1 到 ${MAX_PAGE_COUNT} 页之间`);
  }

  const pages = data.pages.map((page) => {
    if (!Array.isArray(page)) {
      throw new Error("工程文件中存在无效页面");
    }
    return page.map(normalizeStroke);
  });

  return {
    pages,
    pageCount: pages.length,
    exportedAt: typeof data.exportedAt === "string" ? data.exportedAt : null,
  };
}

export async function openAndParseProjectFile() {
  if (!hasTauri()) {
    throw new Error("浏览器环境暂不支持导入 .wbwb 工程文件");
  }

  const filePath = await invoke("choose_wbwb_open_path");
  if (!filePath) return { cancelled: true };

  const content = await invoke("read_text_file", { path: filePath });
  const project = parseProjectFile(content);

  return { cancelled: false, filePath, ...project };
}

export async function confirmProjectReplace() {
  if (!hasTauri()) return "discard";
  return invoke("confirm_project_replace");
}
