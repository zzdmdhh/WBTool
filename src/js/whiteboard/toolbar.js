// 白板工具栏：绘画参数、页面导航、缩略图、菜单和图片导出交互。
import { saveAllPagesAsImages, saveCurrentPage } from "./exporter.js";
import { renderThumbnails } from "./thumbnails.js";
import { closeCurrentWindow } from "../common/exit.js";
import {
  bindPopoverDismiss,
  closeAllPopovers,
  setPopoverOpen,
  togglePopover,
} from "../common/popover.js";
import { openChildWindow } from "../common/tauri-api.js";

const DEFAULT_PEN_COLOR = "#000000";
const DEFAULT_PEN_WIDTH = 4;
const DEFAULT_ERASER_WIDTH = 20;

export function initToolbar(board) {
  const menuButton = document.querySelector("#menuBtn");
  const appMenu = document.querySelector("#appMenu");
  const saveImageButton = document.querySelector("#saveImageBtn");
  const exportRangeMenu = document.querySelector("#exportRangeMenu");
  const settingsEntryButton = document.querySelector("#settingsEntryBtn");
  const exitButton = document.querySelector("#exitWhiteboardBtn");

  const exportCurrentButton = document.querySelector("#exportCurrentBtn");
  const exportAllButton = document.querySelector("#exportAllBtn");
  const exportToast = document.querySelector("#exportToast");

  const penButton = document.querySelector("#penBtn");
  const eraserButton = document.querySelector("#eraserBtn");
  const penPanel = document.querySelector("#penPanel");
  const eraserPanel = document.querySelector("#eraserPanel");

  const penColorButtons = document.querySelectorAll("#penPanel .color-swatch");
  const customColor = document.querySelector("#customColor");
  const strokeWidth = document.querySelector("#strokeWidth");
  const strokeValue = document.querySelector("#strokeValue");
  const strokeDot = document.querySelector("#strokeDot");

  const eraserWidth = document.querySelector("#eraserWidth");
  const eraserValue = document.querySelector("#eraserValue");

  const slideClear = document.querySelector("#slideClear");
  const slideClearFill = document.querySelector("#slideClearFill");
  const slideClearThumb = document.querySelector("#slideClearThumb");

  const prevButton = document.querySelector("#prevPageBtn");
  const nextButton = document.querySelector("#nextPageBtn");
  const pageIndicator = document.querySelector("#pageIndicator");
  const pageIndicatorText = document.querySelector("#pageIndicatorText");
  const thumbnailPanel = document.querySelector("#thumbnailPanel");
  const thumbnailGrid = document.querySelector("#thumbnailGrid");

  const penDraft = {
    color: DEFAULT_PEN_COLOR,
    width: DEFAULT_PEN_WIDTH,
  };
  let eraserDraftWidth = DEFAULT_ERASER_WIDTH;
  let exporting = false;

  board.setColor(penDraft.color);
  board.setLineWidth(penDraft.width);

  let exportToastTimer = null;

  function showExportToast(text, isError = false, duration = 2600) {
    if (!exportToast) return;

    window.clearTimeout(exportToastTimer);
    exportToast.textContent = text;
    exportToast.classList.toggle("is-error", isError);
    exportToast.hidden = !text;

    if (text && duration > 0) {
      exportToastTimer = window.setTimeout(() => {
        exportToast.hidden = true;
      }, duration);
    }
  }

  function syncToolButtons() {
    const activeTool = board.tool;

    [penButton, eraserButton].forEach((button) => {
      if (!button) return;
      const active = button.dataset.tool === activeTool;
      button.classList.toggle("is-active", active);
    });
  }

  function syncPenPanel() {
    penColorButtons.forEach((button) => {
      const active =
        button.dataset.color.toLowerCase() === penDraft.color.toLowerCase();
      button.classList.toggle("is-active", active);
    });

    if (customColor) customColor.value = penDraft.color;
    if (strokeWidth) strokeWidth.value = String(penDraft.width);
    if (strokeValue) strokeValue.textContent = String(penDraft.width);
    if (strokeDot) {
      strokeDot.style.width = `${Math.min(24, penDraft.width + 4)}px`;
      strokeDot.style.height = `${Math.min(24, penDraft.width + 4)}px`;
      strokeDot.style.background = penDraft.color;
    }
  }

  function syncEraserPanel() {
    if (eraserWidth) eraserWidth.value = String(eraserDraftWidth);
    if (eraserValue) eraserValue.textContent = String(eraserDraftWidth);
  }

  function updatePageIndicator() {
    const { index, count } = board.getPageState();

    if (pageIndicatorText) {
      pageIndicatorText.textContent = `${index + 1} / ${count}`;
    }

    if (prevButton) prevButton.disabled = index === 0;
    if (nextButton) {
      nextButton.disabled = index === count - 1 && !board.canAddPage();
      nextButton.title = nextButton.disabled ? "暂时只支持至多 99 个页面" : "下一页";
    }

    if (thumbnailPanel && !thumbnailPanel.hidden) {
      renderThumbnails(thumbnailGrid, board, jumpToPage);
    }
  }

  function jumpToPage(pageIndex) {
    board.goToPage(pageIndex);
    closeAllPopovers();
    updatePageIndicator();
  }

  menuButton?.addEventListener("click", (event) => {
    event.stopPropagation();
    togglePopover(appMenu);
  });

  penButton?.addEventListener("click", (event) => {
    event.stopPropagation();

    if (board.tool !== "pen") {
      board.setTool("pen");
      board.setColor(penDraft.color);
      board.setLineWidth(penDraft.width);
      syncToolButtons();
      syncPenPanel();
      closeAllPopovers();
      return;
    }

    syncPenPanel();
    togglePopover(penPanel);
  });

  eraserButton?.addEventListener("click", (event) => {
    event.stopPropagation();

    if (board.tool !== "eraser") {
      board.setTool("eraser");
      board.setLineWidth(eraserDraftWidth);
      syncToolButtons();
      syncEraserPanel();
      closeAllPopovers();
      return;
    }

    eraserDraftWidth = board.lineWidth;
    syncEraserPanel();
    togglePopover(eraserPanel);
  });

  penColorButtons.forEach((button) => {
    button.addEventListener("click", () => {
      penDraft.color = button.dataset.color;
      board.setColor(penDraft.color);
      syncPenPanel();
    });
  });

  customColor?.addEventListener("input", (event) => {
    penDraft.color = event.target.value;
    board.setColor(penDraft.color);
    syncPenPanel();
  });

  strokeWidth?.addEventListener("input", (event) => {
    penDraft.width = Number(event.target.value);
    board.setLineWidth(penDraft.width);
    syncPenPanel();
  });

  eraserWidth?.addEventListener("input", (event) => {
    eraserDraftWidth = Number(event.target.value);
    board.setLineWidth(eraserDraftWidth);
    syncEraserPanel();
  });

  prevButton?.addEventListener("click", () => {
    board.previousPage();
    updatePageIndicator();
  });

  nextButton?.addEventListener("click", () => {
    board.nextPage();
    updatePageIndicator();
  });

  pageIndicator?.addEventListener("click", (event) => {
    event.stopPropagation();
    const shouldOpen = thumbnailPanel.hidden;
    closeAllPopovers(thumbnailPanel);

    if (shouldOpen) {
      renderThumbnails(thumbnailGrid, board, jumpToPage);
      setPopoverOpen(thumbnailPanel, true);
    } else {
      setPopoverOpen(thumbnailPanel, false);
    }
  });

  saveImageButton?.addEventListener("click", (event) => {
    event.stopPropagation();
    togglePopover(exportRangeMenu);
  });

  exportCurrentButton?.addEventListener("click", async () => {
    if (exporting) return;

    closeAllPopovers();
    exporting = true;
    exportCurrentButton.disabled = true;
    exportAllButton.disabled = true;
    showExportToast("正在准备保存当前页", false, 0);

    try {
      const result = await saveCurrentPage(board);
      if (result.cancelled) {
        showExportToast("已取消保存");
      } else {
        showExportToast("当前页已保存");
      }
    } catch (error) {
      console.error("保存图片失败", error);
      showExportToast("当前页保存失败", true, 4000);
    } finally {
      exporting = false;
      exportCurrentButton.disabled = false;
      exportAllButton.disabled = false;
    }
  });

  exportAllButton?.addEventListener("click", async () => {
    if (exporting) return;

    closeAllPopovers();
    exporting = true;
    exportCurrentButton.disabled = true;
    exportAllButton.disabled = true;
    showExportToast("正在准备保存所有页", false, 0);

    try {
      const result = await saveAllPagesAsImages(board, (current, total) => {
        showExportToast(`正在导出第 ${current}/${total} 页`, false, 0);
      });

      if (result.cancelled) {
        showExportToast("已取消保存");
      } else {
        showExportToast(`已成功保存 ${result.count} 页图片`);
      }
    } catch (error) {
      console.error("批量保存图片失败", error);
      showExportToast("批量导出失败", true, 4000);
    } finally {
      exporting = false;
      exportCurrentButton.disabled = false;
      exportAllButton.disabled = false;
    }
  });

  settingsEntryButton?.addEventListener("click", () => {
    closeAllPopovers();
    openChildWindow("settings", "whiteboard").catch((error) => {
      console.error("打开设置与关于窗口失败", error);
    });
  });

  exitButton?.addEventListener("click", () => {
    void closeCurrentWindow();
  });

  bindPopoverDismiss();
  initSlideToClear();

  board.onChange = updatePageIndicator;
  syncToolButtons();
  syncPenPanel();
  syncEraserPanel();
  updatePageIndicator();

  function initSlideToClear() {
    if (!slideClear || !slideClearThumb || !slideClearFill) return;

    let maxDistance = 0;
    let currentX = 0;
    let startX = 0;
    let startPosition = 0;
    let dragging = false;
    let triggered = false;
    let resetTimer = null;

    const setPosition = (x) => {
      currentX = Math.max(0, Math.min(maxDistance, x));
      slideClearThumb.style.transform = `translateX(${currentX}px)`;
      slideClearFill.style.width = `${currentX + slideClearThumb.offsetWidth}px`;
    };

    const animateToStart = () => {
      window.clearTimeout(resetTimer);
      slideClearThumb.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)";
      slideClearFill.style.transition = "width 220ms cubic-bezier(0.22, 1, 0.36, 1)";
      setPosition(0);

      resetTimer = window.setTimeout(() => {
        slideClearThumb.style.transition = "";
        slideClearFill.style.transition = "";
        triggered = false;
      }, 240);
    };

    const releaseCapture = (pointerId) => {
      try {
        if (slideClearThumb.hasPointerCapture?.(pointerId)) {
          slideClearThumb.releasePointerCapture(pointerId);
        }
      } catch {
        // 忽略指针捕获释放异常。
      }
    };

    slideClearThumb.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      event.stopPropagation();

      window.clearTimeout(resetTimer);
      const trackWidth = slideClear.clientWidth;
      maxDistance = Math.max(
        0,
        trackWidth - slideClearThumb.offsetWidth - 6,
      );

      dragging = true;
      triggered = false;
      startX = event.clientX;
      startPosition = currentX;
      slideClearThumb.style.transition = "";
      slideClearFill.style.transition = "";

      try {
        slideClearThumb.setPointerCapture(event.pointerId);
      } catch {
        // 忽略不支持指针捕获的环境。
      }
    });

    slideClearThumb.addEventListener("pointermove", (event) => {
      if (!dragging) return;

      const distance = event.clientX - startX;
      setPosition(startPosition + distance);

      if (currentX >= maxDistance - 2 && !triggered) {
        triggered = true;
        dragging = false;
        board.clearCurrentPage();
        releaseCapture(event.pointerId);
        animateToStart();
      }
    });

    const finishDrag = (event) => {
      if (!dragging) return;
      dragging = false;
      releaseCapture(event.pointerId);

      if (!triggered) animateToStart();
    };

    slideClearThumb.addEventListener("pointerup", finishDrag);
    slideClearThumb.addEventListener("pointercancel", finishDrag);
  }
}
