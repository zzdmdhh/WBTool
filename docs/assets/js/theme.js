// 官网主题切换：优先读取本地选择，其次跟随系统深浅色设置。
(function () {
  "use strict";

  var STORAGE_KEY = "wbtool-docs-theme";
  var root = document.documentElement;

  function getPreferredTheme() {
    try {
      var saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch (error) {
      // 浏览器禁用本地存储时使用系统主题。
    }

    return window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    root.style.colorScheme = theme;

    var button = document.getElementById("themeToggle");
    if (button) {
      var isDark = theme === "dark";
      button.setAttribute("aria-pressed", String(isDark));
      button.setAttribute(
        "aria-label",
        isDark ? "切换到浅色模式" : "切换到深色模式"
      );
      button.title = isDark ? "切换到浅色模式" : "切换到深色模式";
    }
  }

  applyTheme(getPreferredTheme());

  document.addEventListener("DOMContentLoaded", function () {
    applyTheme(getPreferredTheme());

    var button = document.getElementById("themeToggle");
    if (!button) return;

    button.addEventListener("click", function () {
      var nextTheme =
        root.getAttribute("data-theme") === "dark" ? "light" : "dark";

      applyTheme(nextTheme);

      try {
        window.localStorage.setItem(STORAGE_KEY, nextTheme);
      } catch (error) {
        // 无法持久化时仅保留当前页面会话中的主题。
      }
    });
  });
})();
