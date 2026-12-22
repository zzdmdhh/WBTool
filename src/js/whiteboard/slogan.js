// 白板标语的只读展示和显隐控制，标语内容由设置窗口维护。
export function initSlogan(elements, options = {}) {
  const { card, text } = elements;

  const setVisible = (visible) => {
    if (card) card.hidden = !visible;
  };

  const setText = (value) => {
    if (text && value) text.textContent = value;
  };

  setText(options.initialText);
  setVisible(options.visible !== false);

  return { setText, setVisible };
}
