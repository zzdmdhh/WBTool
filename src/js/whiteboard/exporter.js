// 白板图片编码、单页另存和多页文件夹批量导出。
import { hasTauri, invoke } from "../common/tauri-api.js";

const EXPORT_NAME_PREFIX = "WBT_Whiteboard";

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

export function exportBaseName() {
  return `${EXPORT_NAME_PREFIX}_${timestamp()}`;
}

function imageFormatFromPath(filePath) {
  const extension = filePath.split(".").pop()?.toLowerCase();
  return extension === "jpg" || extension === "jpeg" ? "jpeg" : "png";
}

function canvasToBlob(canvas, format = "png") {
  const mimeType = format === "jpeg" ? "image/jpeg" : "image/png";
  const quality = format === "jpeg" ? 0.92 : undefined;

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("图片生成失败"));
      },
      mimeType,
      quality,
    );
  });
}

async function canvasToBytes(canvas, format = "png") {
  const blob = await canvasToBlob(canvas, format);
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

export async function saveCurrentPage(board, pageIndex = null) {
  const targetIndex =
    Number.isInteger(pageIndex) && pageIndex >= 0
      ? pageIndex
      : board.getPageState().index;

  const defaultName = exportBaseName();
  const canvas = board.renderPageToCanvas(targetIndex);

  if (!hasTauri()) {
    const blob = await canvasToBlob(canvas, "png");
    downloadInBrowser(blob, `${defaultName}.png`);
    return { saved: true, fallback: "browser-download" };
  }

  const selectedPath = await invoke("choose_image_save_path", {
    defaultName,
  });

  if (!selectedPath) {
    return { saved: false, cancelled: true };
  }

  const format = imageFormatFromPath(selectedPath);
  const bytes = await canvasToBytes(canvas, format);

  await invoke("write_binary_file", {
    path: selectedPath,
    bytes,
  });

  return { saved: true, path: selectedPath };
}

export async function saveAllPagesAsImages(board, onProgress = null) {
  const count = board.pageCount;
  const folderName = exportBaseName();

  if (!hasTauri()) {
    for (let index = 0; index < count; index += 1) {
      onProgress?.(index + 1, count);
      const canvas = board.renderPageToCanvas(index);
      const blob = await canvasToBlob(canvas, "png");
      downloadInBrowser(blob, `${String(index + 1).padStart(2, "0")}.png`);
    }

    return { saved: true, fallback: "browser-download", count };
  }

  const parentFolder = await invoke("pick_folder_dialog");
  if (!parentFolder) {
    return { saved: false, cancelled: true };
  }

  const folder = await invoke("create_export_folder", {
    parent: parentFolder,
    folderName,
  });

  const paths = [];

  for (let index = 0; index < count; index += 1) {
    onProgress?.(index + 1, count);

    const fileName = `${String(index + 1).padStart(2, "0")}.png`;
    const canvas = board.renderPageToCanvas(index);
    const bytes = await canvasToBytes(canvas, "png");

    const path = await invoke("write_image_to_folder", {
      folder,
      fileName,
      bytes,
    });

    paths.push(path);
  }

  return { saved: true, count, folder, paths };
}
