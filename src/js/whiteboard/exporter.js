// 白板页面 PNG 合成、单页保存和多页批量导出。
import { invoke } from "../common/tauri-api.js";

function timestamp() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");

  return [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    "-",
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds()),
  ].join("");
}

function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("图片生成失败"));
    }, "image/png");
  });
}

async function canvasToBytes(canvas) {
  const blob = await canvasToPngBlob(canvas);
  const buffer = await blob.arrayBuffer();
  return Array.from(new Uint8Array(buffer));
}

function downloadInBrowser(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function savePageAsImage(board, pageIndex = null) {
  const targetIndex =
    Number.isInteger(pageIndex) && pageIndex >= 0
      ? pageIndex
      : board.getPageState().index;
  const page = targetIndex + 1;
  const fileName = `WBTool-Page-${page}-${timestamp()}.png`;
  const canvas = board.renderPageToCanvas(targetIndex);

  try {
    const bytes = await canvasToBytes(canvas);
    const savedPath = await invoke("save_image_dialog", {
      fileName,
      bytes,
    });

    if (!savedPath) {
      return { saved: false, cancelled: true };
    }

    return { saved: true, path: savedPath };
  } catch (error) {
    if (window.__TAURI__) throw error;

    const blob = await canvasToPngBlob(canvas);
    downloadInBrowser(blob, fileName);
    return { saved: true, fallback: "browser-download" };
  }
}

export async function saveAllPagesAsImages(board, onProgress = null) {
  const count = board.pageCount;
  const stamp = timestamp();

  let folder = null;
  try {
    folder = await invoke("pick_folder_dialog");
  } catch (error) {
    if (!window.__TAURI__) {
      // 浏览器调试环境：逐页下载。
      for (let index = 0; index < count; index += 1) {
        onProgress?.(index + 1, count);
        const canvas = board.renderPageToCanvas(index);
        const blob = await canvasToPngBlob(canvas);
        downloadInBrowser(blob, `WBTool-Page-${index + 1}-${stamp}.png`);
      }

      return { saved: true, fallback: "browser-download", count };
    }

    throw error;
  }

  if (!folder) {
    return { saved: false, cancelled: true };
  }

  const paths = [];

  for (let index = 0; index < count; index += 1) {
    onProgress?.(index + 1, count);

    const fileName = `WBTool-Page-${index + 1}-${stamp}.png`;
    const canvas = board.renderPageToCanvas(index);
    const bytes = await canvasToBytes(canvas);

    const path = await invoke("write_image_to_folder", {
      folder,
      fileName,
      bytes,
    });

    paths.push(path);
  }

  return { saved: true, count, folder, paths };
}
