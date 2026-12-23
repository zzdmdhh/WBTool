// 白板画布核心：笔画绘制、橡皮擦合成、分页数据和缩略图/导出渲染。
const ERASER_WIDTH_RATIO = 2.4;
export const MAX_PAGE_COUNT = 128;
const DEFAULT_PEN_COLOR = "#000000";
const DEFAULT_PEN_WIDTH = 4;
const DEFAULT_ERASER_WIDTH = 20;
const DEFAULT_BOARD_BACKGROUND = "#ffffff";

function midpoint(a, b) {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  };
}

/**
 * 白板核心：
 * - 每一页保存独立笔画数据，翻页后可完整重绘。
 * - 窗口尺寸变化时根据笔画数据重新绘制，避免重置 canvas 后丢内容。
 */
export class Whiteboard {
  constructor(canvas) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new Error("Whiteboard 需要一个 canvas 元素");
    }

    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");

    // 每一页只保存原始笔画序列，橡皮擦也是带 tool 标记的笔画，不保存画布快照。
    this.pages = [[]];
    this.redoStacks = [[]];
    this.pageIndex = 0;
    this.dirty = false;

    this.tool = "pen";
    this.color = DEFAULT_PEN_COLOR;
    this.lineWidth = DEFAULT_PEN_WIDTH;

    this.pointerId = null;
    this.activeStroke = null;
    this.lastPoint = null;
    this.lastMidpoint = null;

    this.cssWidth = 0;
    this.cssHeight = 0;
    this.dpr = 1;

    this.onChange = null;

    this.resizeObserver = new ResizeObserver(() => {
      this.discardActiveStroke();
      this.resize();
    });
    this.resizeObserver.observe(this.canvas);

    this.bindPointerEvents();
    this.resize();
  }

  get pageCount() {
    return this.pages.length;
  }

  getPageState() {
    return {
      index: this.pageIndex,
      count: this.pageCount,
    };
  }

  getAspectRatio() {
    if (this.cssWidth > 0 && this.cssHeight > 0) {
      return this.cssWidth / this.cssHeight;
    }
    return 16 / 9;
  }

  getBackgroundColor() {
    const computedColor = window.getComputedStyle(this.canvas).backgroundColor;
    if (computedColor && computedColor !== "rgba(0, 0, 0, 0)") {
      return computedColor;
    }
    return DEFAULT_BOARD_BACKGROUND;
  }

  getExportSize() {
    return {
      width: this.cssWidth || this.canvas.clientWidth || 1,
      height: this.cssHeight || this.canvas.clientHeight || 1,
    };
  }

  getPageStrokes(pageIndex) {
    return this.pages[pageIndex] || [];
  }

  getSerializablePages() {
    return this.pages.map((strokes) =>
      strokes.map((stroke) => ({
        tool: stroke.tool,
        color: stroke.color,
        width: stroke.width,
        points: stroke.points.map((point) => ({ x: point.x, y: point.y })),
      }))
    );
  }

  replacePages(pages) {
    this.discardActiveStroke();
    this.pages = pages;
    this.redoStacks = pages.map(() => []);
    this.pageIndex = 0;
    this.dirty = false;
    this.redraw();
    this.emitChange();
  }

  markProjectSaved() {
    this.dirty = false;
  }

  markDirty() {
    this.dirty = true;
  }

  getExportScale() {
    // 屏幕渲染限制最高 DPR，避免交互时显存占用过高；离屏导出单独提高分辨率。
    const screenDpr = window.devicePixelRatio || 1;
    return Math.min(Math.max(screenDpr, 2), 4);
  }

  setTool(tool) {
    if (tool !== "pen" && tool !== "eraser") return;
    this.tool = tool;
    this.canvas.dataset.tool = tool;
  }

  setColor(color) {
    if (typeof color === "string" && color) {
      this.color = color;
    }
  }

  setLineWidth(width) {
    const numericWidth = Number(width);
    if (Number.isFinite(numericWidth) && numericWidth > 0) {
      this.lineWidth = numericWidth;
    }
  }

  clearCurrentPage() {
    this.discardActiveStroke();
    this.pages[this.pageIndex] = [];
    this.redoStacks[this.pageIndex] = [];
    this.markDirty();
    this.redraw();
    this.emitChange();
  }

  canUndo() {
    return (this.pages[this.pageIndex] || []).length > 0;
  }

  canRedo() {
    return (this.redoStacks[this.pageIndex] || []).length > 0;
  }

  undo() {
    const strokes = this.pages[this.pageIndex];
    if (!strokes || strokes.length === 0) return false;

    this.discardActiveStroke();
    const stroke = strokes.pop();
    this.redoStacks[this.pageIndex].push(stroke);
    this.markDirty();
    this.redraw();
    this.emitChange();
    return true;
  }

  redo() {
    const redoStack = this.redoStacks[this.pageIndex];
    if (!redoStack || redoStack.length === 0) return false;

    this.discardActiveStroke();
    const stroke = redoStack.pop();
    this.pages[this.pageIndex].push(stroke);
    this.markDirty();
    this.redraw();
    this.emitChange();
    return true;
  }

  previousPage() {
    if (this.pageIndex === 0) return false;

    this.discardActiveStroke();
    this.pageIndex -= 1;
    this.redraw();
    this.emitChange();
    return true;
  }

  canAddPage() {
    return this.pageCount < MAX_PAGE_COUNT;
  }

  nextPage() {
    this.discardActiveStroke();

    if (this.pageIndex < this.pageCount - 1) {
      this.pageIndex += 1;
    } else {
      if (!this.canAddPage()) {
        this.emitChange();
        return false;
      }

      this.pages.push([]);
      this.redoStacks.push([]);
      this.pageIndex = this.pageCount - 1;
      this.markDirty();
    }

    this.redraw();
    this.emitChange();
    return true;
  }

  goToPage(pageIndex) {
    if (
      !Number.isInteger(pageIndex) ||
      pageIndex < 0 ||
      pageIndex >= this.pageCount ||
      pageIndex === this.pageIndex
    ) {
      return false;
    }

    this.discardActiveStroke();
    this.pageIndex = pageIndex;
    this.redraw();
    this.emitChange();
    return true;
  }

  emitChange() {
    if (typeof this.onChange === "function") {
      this.onChange(this.getPageState());
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.cssWidth = width;
    this.cssHeight = height;
    this.dpr = dpr;

    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);

    this.redraw();
  }

  redraw() {
    const ctx = this.ctx;
    const strokes = this.pages[this.pageIndex] || [];

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // 画布底色由 CSS 提供，位图保持透明，避免橡皮擦合成时误删底色。
    ctx.clearRect(0, 0, this.cssWidth, this.cssHeight);

    for (const stroke of strokes) {
      this.drawStroke(stroke, ctx);
    }
  }

  renderThumbnail(pageIndex, targetCtx, width, height) {
    if (!targetCtx) return;

    const strokes = this.pages[pageIndex] || [];
    const sourceWidth = this.cssWidth || width;
    const sourceHeight = this.cssHeight || height;
    const scale = Math.min(width / sourceWidth, height / sourceHeight);
    const offsetX = (width - sourceWidth * scale) / 2;
    const offsetY = (height - sourceHeight * scale) / 2;

    targetCtx.save();
    targetCtx.setTransform(1, 0, 0, 1, 0, 0);
    targetCtx.clearRect(0, 0, width, height);
    targetCtx.translate(offsetX, offsetY);
    targetCtx.scale(scale, scale);

    for (const stroke of strokes) {
      this.drawStroke(stroke, targetCtx);
    }

    targetCtx.restore();

    // 笔画绘制完成后再把画布底色垫到透明像素下方，避免橡皮擦误删底色。
    targetCtx.save();
    targetCtx.globalCompositeOperation = "destination-over";
    targetCtx.fillStyle = this.getBackgroundColor();
    targetCtx.fillRect(0, 0, width, height);
    targetCtx.restore();
  }

  renderPageToCanvas(pageIndex, exportScale = this.getExportScale()) {
    const { width: cssWidth, height: cssHeight } = this.getExportSize();
    const scale = Number.isFinite(exportScale) && exportScale > 0
      ? exportScale
      : this.getExportScale();
    const width = Math.round(cssWidth * scale);
    const height = Math.round(cssHeight * scale);

    // 笔画层保持透明，橡皮擦只擦除笔画像素；最后整体合成当前画布底色，
    // 因此导出的 JPG/PNG 不依赖透明通道，也不会产生白色覆盖擦痕。
    const strokeLayer = document.createElement("canvas");
    strokeLayer.width = width;
    strokeLayer.height = height;

    const layerCtx = strokeLayer.getContext("2d");
    layerCtx.setTransform(scale, 0, 0, scale, 0, 0);

    for (const stroke of this.pages[pageIndex] || []) {
      this.drawStroke(stroke, layerCtx);
    }

    const output = document.createElement("canvas");
    output.width = width;
    output.height = height;

    const outputCtx = output.getContext("2d");
    outputCtx.fillStyle = this.getBackgroundColor();
    outputCtx.fillRect(0, 0, width, height);
    outputCtx.drawImage(strokeLayer, 0, 0);

    return output;
  }

  bindPointerEvents() {
    this.canvas.addEventListener("pointerdown", (event) => {
      this.handlePointerDown(event);
    });

    this.canvas.addEventListener("pointermove", (event) => {
      this.handlePointerMove(event);
    });

    this.canvas.addEventListener("pointerup", (event) => {
      this.handlePointerUp(event);
    });

    this.canvas.addEventListener("pointercancel", (event) => {
      this.handlePointerCancel(event);
    });
  }

  getPoint(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }

  isEraserStroke(stroke) {
    return stroke.tool === "eraser";
  }

  strokeWidthFor(stroke) {
    return this.isEraserStroke(stroke)
      ? stroke.width * ERASER_WIDTH_RATIO
      : stroke.width;
  }

  applyStrokeStyle(stroke, ctx = this.ctx) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = this.strokeWidthFor(stroke);

    if (this.isEraserStroke(stroke)) {
      // 橡皮擦不使用白色颜料，只在笔画层按擦除规则降低已有笔画透明度。
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "rgba(0, 0, 0, 1)";
      ctx.fillStyle = "rgba(0, 0, 0, 1)";
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = stroke.color;
      ctx.fillStyle = stroke.color;
    }
  }

  drawDot(point, stroke, ctx = this.ctx) {
    const radius = this.strokeWidthFor(stroke) / 2;

    this.applyStrokeStyle(stroke, ctx);
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  drawStroke(stroke, ctx = this.ctx) {
    const points = stroke.points;
    if (!points || points.length === 0) return;

    this.drawDot(points[0], stroke, ctx);

    if (points.length === 1) return;

    this.applyStrokeStyle(stroke, ctx);

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);

    for (let i = 1; i < points.length - 1; i += 1) {
      const mid = midpoint(points[i], points[i + 1]);
      ctx.quadraticCurveTo(points[i].x, points[i].y, mid.x, mid.y);
    }

    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }

  handlePointerDown(event) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (this.pointerId !== null) return;

    event.preventDefault();

    const point = this.getPoint(event);
    const stroke = {
      // tool 为 pen 或 eraser，是笔画类型标记；橡皮擦不保存为白色画笔。
      tool: this.tool,
      color: this.color,
      width: this.lineWidth,
      points: [point],
    };

    this.pointerId = event.pointerId;
    this.activeStroke = stroke;
    this.lastPoint = point;
    this.lastMidpoint = point;

    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch {
      // 部分 WebView 不支持指针捕获时，仍可接收常规指针事件。
    }

    this.drawDot(point, stroke);
  }

  handlePointerMove(event) {
    if (
      !this.activeStroke ||
      event.pointerId !== this.pointerId ||
      !this.lastPoint ||
      !this.lastMidpoint
    ) {
      return;
    }

    event.preventDefault();

    const point = this.getPoint(event);
    const midpointNow = midpoint(this.lastPoint, point);
    const ctx = this.ctx;

    this.applyStrokeStyle(this.activeStroke, ctx);
    ctx.beginPath();
    ctx.moveTo(this.lastMidpoint.x, this.lastMidpoint.y);
    ctx.quadraticCurveTo(
      this.lastPoint.x,
      this.lastPoint.y,
      midpointNow.x,
      midpointNow.y,
    );
    ctx.stroke();

    this.activeStroke.points.push(point);
    this.lastPoint = point;
    this.lastMidpoint = midpointNow;
  }

  handlePointerUp(event) {
    if (!this.activeStroke || event.pointerId !== this.pointerId) return;

    if (this.lastPoint && this.lastMidpoint) {
      const ctx = this.ctx;
      this.applyStrokeStyle(this.activeStroke, ctx);
      ctx.beginPath();
      ctx.moveTo(this.lastMidpoint.x, this.lastMidpoint.y);
      ctx.lineTo(this.lastPoint.x, this.lastPoint.y);
      ctx.stroke();
    }

    this.pages[this.pageIndex].push(this.activeStroke);
    this.redoStacks[this.pageIndex].length = 0;
    this.markDirty();
    this.releasePointer(event.pointerId);
    this.resetPointerState();
    this.emitChange();
  }

  handlePointerCancel(event) {
    if (event.pointerId !== this.pointerId) return;

    this.releasePointer(event.pointerId);
    this.resetPointerState();
    this.redraw();
  }

  releasePointer(pointerId) {
    try {
      if (this.canvas.hasPointerCapture?.(pointerId)) {
        this.canvas.releasePointerCapture(pointerId);
      }
    } catch {
      // 忽略指针捕获已释放的情况。
    }
  }

  resetPointerState() {
    this.pointerId = null;
    this.activeStroke = null;
    this.lastPoint = null;
    this.lastMidpoint = null;
  }

  discardActiveStroke() {
    if (this.pointerId !== null) {
      this.releasePointer(this.pointerId);
    }
    this.resetPointerState();
  }
}
