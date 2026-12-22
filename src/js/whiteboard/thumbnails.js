// 白板缩略图网格渲染和页面跳转入口。
const THUMBNAIL_WIDTH = 360;

export function renderThumbnails(container, board, onSelectPage) {
  if (!container) return;

  const { count, index } = board.getPageState();
  const aspectRatio = board.getAspectRatio() || 16 / 9;
  const thumbnailHeight = Math.max(100, Math.round(THUMBNAIL_WIDTH / aspectRatio));

  container.replaceChildren();

  for (let pageIndex = 0; pageIndex < count; pageIndex += 1) {
    const item = document.createElement("button");
    item.type = "button";
    item.className =
      "thumbnail-item" + (pageIndex === index ? " is-active" : "");
    item.title = `跳转到第 ${pageIndex + 1} 页`;

    const canvas = document.createElement("canvas");
    canvas.width = THUMBNAIL_WIDTH;
    canvas.height = thumbnailHeight;

    const label = document.createElement("span");
    label.textContent = `第 ${pageIndex + 1} 页`;

    board.renderThumbnail(
      pageIndex,
      canvas.getContext("2d"),
      THUMBNAIL_WIDTH,
      thumbnailHeight,
    );

    item.append(canvas, label);
    item.addEventListener("click", () => onSelectPage(pageIndex));
    container.appendChild(item);
  }
}
