// 白板标语的只读展示和显隐控制，标语内容由设置窗口维护。
export function initSlogan(elements, options = {}) {
  const { card, text } = elements;
  let enabled = options.visible !== false;
  let content = options.initialText || "";
  let fontSize = options.fontSize || null;
  let color = options.color || null;

  function render() {
    if (text) {
      text.textContent = content;
      if (fontSize) text.style.fontSize = `${fontSize}px`;
      if (color) text.style.color = color;
    }
    if (card) card.hidden = !enabled || !content.trim();
  }

  function setVisible(visible) {
    enabled = Boolean(visible);
    render();
  }

  function setText(value) {
    content = typeof value === "string" ? value : "";
    render();
  }

  function setStyle(style = {}) {
    if (Number.isFinite(Number(style.fontSize))) {
      fontSize = Number(style.fontSize);
    }
    if (typeof style.color === "string" && style.color) {
      color = style.color;
    }
    render();
  }

  render();

  return { setText, setVisible, setStyle };
}
