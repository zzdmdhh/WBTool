// PDF 矢量导出：按笔画数据生成路径，并提前计算橡皮擦造成的可见断点。
import { hasTauri, invoke } from "../common/tauri-api.js";
import { exportBaseName } from "./exporter.js";

const PX_TO_PT = 72 / 96;
const ERASE_EPSILON = 0.5;

function getJsPdfConstructor() {
  return window.jspdf?.jsPDF;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function midpoint(a, b) {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  };
}

function distanceSquared(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function distanceToSegment(point, start, end) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared === 0) {
    return Math.hypot(point.x - start.x, point.y - start.y);
  }

  const t = clamp(
    ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared,
    0,
    1,
  );
  const projectedX = start.x + dx * t;
  const projectedY = start.y + dy * t;

  return Math.hypot(point.x - projectedX, point.y - projectedY);
}

function appendPoint(points, point) {
  const last = points[points.length - 1];
  if (!last || distanceSquared(last, point) > 0.01) {
    points.push({ x: point.x, y: point.y });
  }
}

function sampleLine(start, end, step, points) {
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const count = Math.max(1, Math.ceil(length / step));

  for (let i = 1; i <= count; i += 1) {
    const t = i / count;
    appendPoint(points, {
      x: start.x + (end.x - start.x) * t,
      y: start.y + (end.y - start.y) * t,
    });
  }
}

function sampleQuadratic(start, control, end, step, points) {
  const approximateLength =
    Math.hypot(control.x - start.x, control.y - start.y) +
    Math.hypot(end.x - control.x, end.y - control.y);
  const count = Math.max(1, Math.ceil(approximateLength / step));

  for (let i = 1; i <= count; i += 1) {
    const t = i / count;
    const inverseT = 1 - t;
    appendPoint(points, {
      x:
        inverseT * inverseT * start.x +
        2 * inverseT * t * control.x +
        t * t * end.x,
      y:
        inverseT * inverseT * start.y +
        2 * inverseT * t * control.y +
        t * t * end.y,
    });
  }
}

// 将画布使用的二次曲线笔画展平为密集折线，便于做擦除区域命中计算。
function flattenStroke(stroke, step) {
  const rawPoints = stroke.points || [];
  if (rawPoints.length === 0) return [];
  if (rawPoints.length === 1) return [{ ...rawPoints[0] }];

  const points = [{ ...rawPoints[0] }];
  let current = rawPoints[0];

  for (let i = 1; i < rawPoints.length - 1; i += 1) {
    const control = rawPoints[i];
    const end = midpoint(control, rawPoints[i + 1]);
    sampleQuadratic(current, control, end, step, points);
    current = end;
  }

  sampleLine(current, rawPoints[rawPoints.length - 1], step, points);
  return points;
}

function buildErasers(strokes, board) {
  const erasers = [];

  strokes.forEach((stroke, index) => {
    if (stroke.tool !== "eraser") return;

    const width = board.strokeWidthFor(stroke);
    const radius = width / 2;
    const step = clamp(width / 3, 1.5, 6);
    const points = flattenStroke(stroke, step);
    const bounds = points.reduce(
      (result, point) => ({
        minX: Math.min(result.minX, point.x),
        minY: Math.min(result.minY, point.y),
        maxX: Math.max(result.maxX, point.x),
        maxY: Math.max(result.maxY, point.y),
      }),
      {
        minX: Number.POSITIVE_INFINITY,
        minY: Number.POSITIVE_INFINITY,
        maxX: Number.NEGATIVE_INFINITY,
        maxY: Number.NEGATIVE_INFINITY,
      },
    );

    erasers.push({ index, points, radius, bounds });
  });

  return erasers;
}

function isPointErased(point, penIndex, erasers) {
  for (const eraser of erasers) {
    // 橡皮擦只影响它出现之前已经绘制的笔画。
    if (eraser.index <= penIndex) continue;

    const { bounds, radius } = eraser;
    if (
      point.x < bounds.minX - radius ||
      point.x > bounds.maxX + radius ||
      point.y < bounds.minY - radius ||
      point.y > bounds.maxY + radius
    ) {
      continue;
    }

    for (let i = 1; i < eraser.points.length; i += 1) {
      const distance = distanceToSegment(
        point,
        eraser.points[i - 1],
        eraser.points[i],
      );
      if (distance <= radius + ERASE_EPSILON) return true;
    }

    if (eraser.points.length === 1) {
      const distance = Math.hypot(
        point.x - eraser.points[0].x,
        point.y - eraser.points[0].y,
      );
      if (distance <= radius + ERASE_EPSILON) return true;
    }
  }

  return false;
}

// 返回擦除后仍然可见的连续笔画段；橡皮擦本身不会进入 PDF。
export function collectVisiblePenPaths(board, pageIndex) {
  const strokes = board.getPageStrokes(pageIndex);
  const erasers = buildErasers(strokes, board);
  const visiblePaths = [];

  strokes.forEach((stroke, strokeIndex) => {
    if (stroke.tool === "eraser") return;

    const width = board.strokeWidthFor(stroke);
    const sampleStep = clamp(width / 2, 1, 4);
    const samples = flattenStroke(stroke, sampleStep);
    let currentRun = [];

    const flushRun = () => {
      if (currentRun.length > 0) {
        visiblePaths.push({
          color: stroke.color,
          width,
          points: currentRun,
        });
      }
      currentRun = [];
    };

    for (const point of samples) {
      if (isPointErased(point, strokeIndex, erasers)) {
        flushRun();
      } else {
        currentRun.push(point);
      }
    }

    flushRun();
  });

  return visiblePaths;
}

function parseColor(value) {
  const fallback = { r: 255, g: 255, b: 255 };
  if (typeof value !== "string") return fallback;

  const normalized = value.trim().toLowerCase();

  if (normalized.startsWith("#")) {
    let hex = normalized.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split("")
        .map((character) => character + character)
        .join("");
    }

    if (!/^[0-9a-f]{6}$/.test(hex)) return fallback;

    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
    };
  }

  const match = normalized.match(
    /rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*,\s*([\d.]+))?\s*\)/,
  );

  if (!match) return fallback;

  const alpha = match[4] === undefined ? 1 : Number(match[4]);
  if (alpha === 0) return fallback;

  return {
    r: Number(match[1]),
    g: Number(match[2]),
    b: Number(match[3]),
  };
}

function drawPage(doc, board, pageIndex, pageWidth, pageHeight) {
  const background = parseColor(board.getBackgroundColor());
  doc.setFillColor(background.r, background.g, background.b);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  const paths = collectVisiblePenPaths(board, pageIndex);

  for (const path of paths) {
    const color = parseColor(path.color);
    const lineWidth = path.width * PX_TO_PT;

    doc.setDrawColor(color.r, color.g, color.b);
    doc.setFillColor(color.r, color.g, color.b);
    doc.setLineWidth(lineWidth);
    doc.setLineCap("round");
    doc.setLineJoin("round");

    if (path.points.length === 1) {
      const point = path.points[0];
      doc.circle(
        point.x * PX_TO_PT,
        point.y * PX_TO_PT,
        lineWidth / 2,
        "F",
      );
      continue;
    }

    doc.moveTo(
      path.points[0].x * PX_TO_PT,
      path.points[0].y * PX_TO_PT,
    );

    for (let i = 1; i < path.points.length; i += 1) {
      doc.lineTo(
        path.points[i].x * PX_TO_PT,
        path.points[i].y * PX_TO_PT,
      );
    }

    doc.stroke();
  }
}

export async function saveCurrentPageAsPdf(board, pageIndex = null) {
  const JsPdf = getJsPdfConstructor();
  if (!JsPdf) {
    throw new Error("PDF 组件未加载");
  }

  const targetIndex =
    Number.isInteger(pageIndex) && pageIndex >= 0
      ? pageIndex
      : board.getPageState().index;

  const { width: cssWidth, height: cssHeight } = board.getExportSize();
  const pageWidth = cssWidth * PX_TO_PT;
  const pageHeight = cssHeight * PX_TO_PT;
  const orientation = pageWidth >= pageHeight ? "landscape" : "portrait";

  const doc = new JsPdf({
    orientation,
    unit: "pt",
    format: [pageWidth, pageHeight],
    compress: true,
  });

  drawPage(doc, board, targetIndex, pageWidth, pageHeight);

  const defaultName = exportBaseName();

  if (!hasTauri()) {
    doc.save(`${defaultName}.pdf`);
    return { saved: true, fallback: "browser-download" };
  }

  const selectedPath = await invoke("choose_pdf_save_path", {
    defaultName,
  });

  if (!selectedPath) {
    return { saved: false, cancelled: true };
  }

  const arrayBuffer = doc.output("arraybuffer");
  const bytes = Array.from(new Uint8Array(arrayBuffer));

  await invoke("write_binary_file", {
    path: selectedPath,
    bytes,
  });

  return { saved: true, path: selectedPath };
}
