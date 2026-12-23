// 悬浮面板的展开状态、互斥关闭和点击外部/Esc 收起逻辑。
export function setPopoverOpen(panel, open) {
  if (!panel) return;
  panel.hidden = !open;
}

export function closeAllPopovers(exceptPanel = null) {
  document.querySelectorAll(".popover").forEach((panel) => {
    const containsActiveSubmenu =
      exceptPanel && panel.contains(exceptPanel);

    if (panel !== exceptPanel && !containsActiveSubmenu) {
      panel.hidden = true;
    }
  });
}

export function togglePopover(panel) {
  if (!panel) return;

  const shouldOpen = panel.hidden;
  closeAllPopovers(panel);
  setPopoverOpen(panel, shouldOpen);
}

export function bindPopoverDismiss() {
  document.addEventListener("pointerdown", (event) => {
    if (!event.target.closest(".has-popover, .popover")) {
      closeAllPopovers();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeAllPopovers();
    }
  });
}
