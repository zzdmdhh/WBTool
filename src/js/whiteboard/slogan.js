// 白板标语的只读展示和显隐控制，标语内容由设置窗口维护。
export function initSlogan(elements, options = {}) {
  const { card, text } = elements;
  let enabled = options.visible !== false;
  let content = options.initialText || "";

  function render() {
    if (text) text.textContent = content;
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

  render();

  return { setText, setVisible };
}
