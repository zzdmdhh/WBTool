// 白板本机日期和时间显示，每秒刷新一次。
function pad2(value) {
  return String(value).padStart(2, "0");
}

export function startClock(dateElement, timeElement) {
  if (!(dateElement instanceof HTMLElement) || !(timeElement instanceof HTMLElement)) {
    return () => {};
  }

  const update = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = pad2(now.getMonth() + 1);
    const day = pad2(now.getDate());
    const hours = pad2(now.getHours());
    const minutes = pad2(now.getMinutes());
    const seconds = pad2(now.getSeconds());

    dateElement.textContent = `${year}年${month}月${day}日`;
    timeElement.textContent = `${hours}:${minutes}:${seconds}`;
  };

  update();
  const timerId = window.setInterval(update, 1000);

  return () => window.clearInterval(timerId);
}
