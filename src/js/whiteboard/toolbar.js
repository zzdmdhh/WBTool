// 白板工具栏：绘画参数、页面导航、缩略图、菜单和图片导出交互。
import { saveAllPagesAsImages, savePageAsImage } from "./exporter.js";
import { renderThumbnails } from "./thumbnails.js";
import { closeCurrentWindow } from "../common/exit.js";
import { openChildWindow } from "../common/tauri-api.js";

const DEFAULT_PEN_COLOR = "#000000";
const DEFAULT_PEN_WIDTH = 4;
const DEFAULT_ERASER_WIDTH = 18;

export function initToolbar(board) {
  const menuButton = document.querySelector("#menuBtn");
  const appMenu = document.querySelector("#appMenu");
  const saveImageButton = document.querySelector("#saveImageBtn");
  const aboutButton = document.querySelector("#aboutBtn");
  const exitButton = document.querySelector("#exitWhiteboardBtn");

  const exportModal = document.querySelector("#exportModal");
  const exportCurrentButton = document.querySelector("#exportCurrentBtn");
  const exportAllButton = document.querySelector("#exportAllBtn");
  const exportCancelButton = document.querySelector("#exportCancelBtn");
  const exportStatus = document.querySelector("#exportStatus");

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

  function setPopoverOpen(panel, trigger, open) {
    if (!panel || !trigger) return;
    panel.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
  }

  function closeAllPopovers(exceptPanel = null) {
    document.querySelectorAll(".popover").forEach((panel) => {
      if (panel !== exceptPanel) panel.hidden = true;
    });

    document.querySelectorAll("[aria-controls]").forEach((trigger) => {
      const controlled = document.getElementById(
        trigger.getAttribute("aria-controls"),
      );
      if (controlled !== exceptPanel) {
        trigger.setAttribute("aria-expanded", "false");
      }
    });
  }

  function togglePopover(panel, trigger) {
    const shouldOpen = panel.hidden;
    closeAllPopovers(panel);
    setPopoverOpen(panel, trigger, shouldOpen);
  }

  function setExportStatus(text, isError = false) {
    if (!exportStatus) return;
    exportStatus.textContent = text;
    exportStatus.classList.toggle("is-error", isError);
  }

  function openExportModal() {
    closeAllPopovers();
    setExportStatus("");
    exportModal.hidden = false;
  }

  function closeExportModal() {
    if (exporting) return;
    exportModal.hidden = true;
  }

  document.addEventListener("pointerdown", (event) => {
    if (!event.target.closest(".has-popover, .popover")) {
      closeAllPopovers();
    }

    if (
      exportModal &&
      !exportModal.hidden &&
      event.target === exportModal
    ) {
      closeExportModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;

    if (exportModal && !exportModal.hidden) {
      closeExportModal();
      return;
    }

    closeAllPopovers();
  });

  function syncToolButtons() {
    const activeTool = board.tool;

    [penButton, eraserButton].forEach((button) => {
      if (!button) return;
      const active = button.dataset.tool === activeTool;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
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
      nextButton.title = nextButton.disabled ? "最多支持 99 页" : "下一页";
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
    togglePopover(appMenu, menuButton);
  });

  penButton?.addEventListener("click", (event) => {
    event.stopPropagation();
    board.setTool("pen");
    board.setColor(penDraft.color);
    board.setLineWidth(penDraft.width);
    syncToolButtons();
    syncPenPanel();
    togglePopover(penPanel, penButton);
  });

  eraserButton?.addEventListener("click", (event) => {
    event.stopPropagation();

    eraserDraftWidth =
      board.tool === "eraser" ? board.lineWidth : eraserDraftWidth;

    board.setTool("eraser");
    board.setLineWidth(eraserDraftWidth);
    syncToolButtons();
    syncEraserPanel();
    togglePopover(eraserPanel, eraserButton);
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
      setPopoverOpen(thumbnailPanel, pageIndicator, true);
    } else {
      setPopoverOpen(thumbnailPanel, pageIndicator, false);
    }
  });

  saveImageButton?.addEventListener("click", () => {
    openExportModal();
  });

  exportCancelButton?.addEventListener("click", closeExportModal);

  exportCurrentButton?.addEventListener("click", async () => {
    if (exporting) return;
    exporting = true;
    exportCurrentButton.disabled = true;
    exportAllButton.disabled = true;
    setExportStatus("正在生成当前页图片…");

    try {
      const result = await savePageAsImage(board);
      if (result.cancelled) {
        setExportStatus("已取消保存。");
      } else {
        exportModal.hidden = true;
      }
    } catch (error) {
      console.error("保存图片失败", error);
      setExportStatus("保存失败，请更换位置后重试。", true);
    } finally {
      exporting = false;
      exportCurrentButton.disabled = false;
      exportAllButton.disabled = false;
    }
  });

  exportAllButton?.addEventListener("click", async () => {
    if (exporting) return;
    exporting = true;
    exportCurrentButton.disabled = true;
    exportAllButton.disabled = true;
    setExportStatus("正在准备批量导出…");

    try {
      const result = await saveAllPagesAsImages(board, (current, total) => {
        setExportStatus(`正在导出第 ${current} / ${total} 页…`);
      });

      if (result.cancelled) {
        setExportStatus("已取消导出。");
      } else {
        exportModal.hidden = true;
      }
    } catch (error) {
      console.error("批量保存图片失败", error);
      setExportStatus("批量导出失败，请更换文件夹后重试。", true);
    } finally {
      exporting = false;
      exportCurrentButton.disabled = false;
      exportAllButton.disabled = false;
    }
  });

  aboutButton?.addEventListener("click", () => {
    closeAllPopovers();
    openChildWindow("settings", "about:whiteboard").catch((error) => {
      console.error("打开关于页面失败", error);
    });
  });

  exitButton?.addEventListener("click", () => {
    void closeCurrentWindow();
  });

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
      slideClear.setAttribute(
        "aria-valuenow",
        maxDistance > 0 ? String(Math.round((currentX / maxDistance) * 100)) : "0",
      );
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
