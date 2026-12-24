// 主界面右侧 U 盘文件管理器：浏览、打开、重命名、删除、新建文件夹和拖拽移动。
import { invoke } from "../common/tauri-api.js";
import { escapeHtml } from "../common/html.js";

const RULE_LABELS = {
  allowed: "允许使用",
  blocked: "禁止使用",
  unconfigured: "未配置规则",
};

function formatSize(size) {
  if (!size) return "";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = size;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function fileIconSvg(isDirectory) {
  if (isDirectory) {
    return `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"></path>
      </svg>
    `;
  }

  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"></path>
      <path d="M14 3v5h5"></path>
    </svg>
  `;
}

export class UsbFileManager {
  constructor(root, { requestDeleteConfirm } = {}) {
    this.root = root;
    this.requestDeleteConfirm = requestDeleteConfirm;
    this.drives = [];
    this.resolvePort = () => null;
    this.selectedLetter = null;
    this.currentPath = null;
    this.entries = [];
    this.editingPath = null;
    this.loading = false;
    this.dragSourcePath = null;

    this.renderShell();
    this.bindEvents();
  }

  renderShell() {
    this.root.innerHTML = `
      <div class="usb-manager">
        <div data-role="drive-bar" class="usb-drive-bar"></div>
        <div data-role="browser" class="usb-browser" hidden>
          <div class="usb-toolbar">
            <button data-action="back" class="usb-tool-button" type="button" title="返回上一级">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"></path></svg>
            </button>
            <div data-role="breadcrumb" class="usb-breadcrumb"></div>
            <button data-action="new-folder" class="usb-tool-button usb-text-button" type="button">
              新建文件夹
            </button>
          </div>
          <div data-role="file-list" class="usb-file-list"></div>
        </div>
        <p data-role="message" class="usb-empty">正在检测 U 盘……</p>
      </div>
    `;

    this.driveBar = this.root.querySelector('[data-role="drive-bar"]');
    this.browser = this.root.querySelector('[data-role="browser"]');
    this.breadcrumb = this.root.querySelector('[data-role="breadcrumb"]');
    this.fileList = this.root.querySelector('[data-role="file-list"]');
    this.message = this.root.querySelector('[data-role="message"]');
    this.backButton = this.root.querySelector('[data-action="back"]');
    this.newFolderButton = this.root.querySelector('[data-action="new-folder"]');
  }

  bindEvents() {
    this.driveBar.addEventListener("click", (event) => {
      const tab = event.target.closest("[data-letter]");
      if (!tab) return;
      this.selectedLetter = tab.dataset.letter;
      this.currentPath = `${this.selectedLetter}\\`;
      this.editingPath = null;
      this.renderDriveBar();
      void this.loadEntries();
    });

    this.backButton.addEventListener("click", () => {
      if (!this.currentPath) return;
      const parent = this.parentPath(this.currentPath);
      if (parent) void this.navigate(parent);
    });

    this.newFolderButton.addEventListener("click", () => void this.createFolder());

    this.breadcrumb.addEventListener("click", (event) => {
      const item = event.target.closest("[data-path]");
      if (!item) return;
      void this.navigate(item.dataset.path);
    });

    this.fileList.addEventListener("dblclick", (event) => {
      const row = event.target.closest(".usb-file-row");
      if (!row || this.editingPath) return;
      if (event.target.closest("button, input")) return;

      if (row.dataset.isDir === "true") {
        void this.navigate(row.dataset.path);
      } else {
        void this.openFile(row.dataset.path);
      }
    });

    this.fileList.addEventListener("click", (event) => {
      const actionButton = event.target.closest("[data-file-action]");
      if (!actionButton) return;

      const row = actionButton.closest(".usb-file-row");
      if (!row) return;

      const path = row.dataset.path;
      if (actionButton.dataset.fileAction === "rename") {
        this.startRename(path);
      } else if (actionButton.dataset.fileAction === "delete") {
        void this.deleteEntry(path, row.dataset.name);
      }
    });

    this.fileList.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== "Escape") return;
      const input = event.target.closest(".usb-rename-input");
      if (!input) return;

      event.preventDefault();
      if (event.key === "Enter") {
        void this.commitRename(input);
      } else {
        this.editingPath = null;
        this.renderEntries();
      }
    });

    this.fileList.addEventListener("focusout", (event) => {
      const input = event.target.closest(".usb-rename-input");
      if (!input || this.editingPath !== input.dataset.path) return;
      void this.commitRename(input);
    });

    this.fileList.addEventListener("dragstart", (event) => {
      const row = event.target.closest(".usb-file-row[draggable='true']");
      if (!row || this.editingPath) {
        event.preventDefault();
        return;
      }

      this.dragSourcePath = row.dataset.path;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", row.dataset.path);
    });

    this.fileList.addEventListener("dragend", () => {
      this.dragSourcePath = null;
      this.clearDropTargets();
    });

    this.fileList.addEventListener("dragover", (event) => {
      const folderRow = event.target.closest(".usb-file-row[data-is-dir='true']");
      if (!folderRow || !this.canDropOn(folderRow.dataset.path)) return;

      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      this.clearDropTargets();
      folderRow.classList.add("is-drop-target");
    });

    this.fileList.addEventListener("dragleave", (event) => {
      const folderRow = event.target.closest(".usb-file-row");
      if (folderRow && !folderRow.contains(event.relatedTarget)) {
        folderRow.classList.remove("is-drop-target");
      }
    });

    this.fileList.addEventListener("drop", (event) => {
      const folderRow = event.target.closest(".usb-file-row[data-is-dir='true']");
      if (!folderRow || !this.canDropOn(folderRow.dataset.path)) return;

      event.preventDefault();
      const sourcePath =
        this.dragSourcePath || event.dataTransfer.getData("text/plain");
      const destinationPath = folderRow.dataset.path;
      this.clearDropTargets();
      void this.moveEntry(sourcePath, destinationPath);
    });
  }

  showMessage(text) {
    this.drives = [];
    this.selectedLetter = null;
    this.currentPath = null;
    this.entries = [];
    this.browser.hidden = true;
    this.driveBar.innerHTML = "";
    this.message.hidden = false;
    this.message.textContent = text;
  }

  update(drives, resolvePort) {
    this.drives = Array.isArray(drives) ? drives : [];
    this.resolvePort = typeof resolvePort === "function" ? resolvePort : () => null;

    if (!this.drives.length) {
      this.showMessage("未检测到 U 盘。");
      return;
    }

    this.message.hidden = true;
    this.browser.hidden = false;

    if (!this.drives.some((drive) => drive.letter === this.selectedLetter)) {
      this.selectedLetter = this.drives[0].letter;
      this.currentPath = `${this.selectedLetter}\\`;
      this.editingPath = null;
      void this.loadEntries();
    }

    this.renderDriveBar();
  }

  currentDrive() {
    return this.drives.find((drive) => drive.letter === this.selectedLetter) || null;
  }

  renderDriveBar() {
    this.driveBar.innerHTML = this.drives
      .map((drive) => {
        const port = this.resolvePort(drive.portId || "unknown");
        const portName = port?.name || "USB 端口";
        const rule = port?.rule || "unconfigured";
        const active = drive.letter === this.selectedLetter;
        const label = drive.label ? drive.label : "可移动磁盘";

        return `
          <button
            class="usb-drive-tab${active ? " is-active" : ""} rule-${escapeHtml(rule)}"
            type="button"
            data-letter="${escapeHtml(drive.letter)}"
          >
            <span class="usb-drive-letter">${escapeHtml(drive.letter)}</span>
            <span class="usb-drive-meta">
              <strong>${escapeHtml(portName)}</strong>
              <span>${escapeHtml(label)} · ${escapeHtml(RULE_LABELS[rule] || RULE_LABELS.unconfigured)}</span>
            </span>
          </button>
        `;
      })
      .join("");
  }

  pathSegments(path) {
    const root = `${this.selectedLetter}\\`;
    const relative = path === root ? "" : path.slice(root.length);
    return relative.split("\\").filter(Boolean);
  }

  parentPath(path) {
    const root = `${this.selectedLetter}\\`;
    if (path === root) return null;

    const normalized = path.endsWith("\\") ? path.slice(0, -1) : path;
    const index = normalized.lastIndexOf("\\");
    if (index <= 2) return root;
    return normalized.slice(0, index);
  }

  renderBreadcrumb() {
    const root = `${this.selectedLetter}\\`;
    const segments = this.pathSegments(this.currentPath);
    const items = [`<button type="button" data-path="${escapeHtml(root)}">U 盘根目录</button>`];

    let cumulative = root;
    segments.forEach((segment, index) => {
      cumulative = `${cumulative}${segment}${index === segments.length - 1 ? "" : "\\"}`;
      items.push(
        `<span class="usb-crumb-separator">/</span>`,
        `<button type="button" data-path="${escapeHtml(cumulative)}">${escapeHtml(segment)}</button>`
      );
    });

    this.breadcrumb.innerHTML = items.join("");
    this.backButton.disabled = this.currentPath === root;
  }

  async loadEntries() {
    if (!this.selectedLetter || !this.currentPath) return;

    this.loading = true;
    this.renderBreadcrumb();
    this.fileList.innerHTML = '<p class="usb-empty">正在读取文件……</p>';

    try {
      this.entries = await invoke("list_usb_files", {
        letter: this.selectedLetter,
        folder: this.currentPath,
      });
      this.renderEntries();
    } catch (error) {
      this.fileList.innerHTML = `<p class="usb-empty">${escapeHtml(String(error?.message || error || "文件读取失败"))}</p>`;
    } finally {
      this.loading = false;
    }
  }

  renderEntries() {
    this.renderBreadcrumb();

    if (!this.entries.length) {
      this.fileList.innerHTML = '<p class="usb-empty">此文件夹为空。</p>';
      return;
    }

    this.fileList.innerHTML = this.entries
      .map((entry) => {
        const isEditing = this.editingPath === entry.path;
        const safePath = escapeHtml(entry.path);
        const safeName = escapeHtml(entry.name);
        const meta = entry.isDir ? "文件夹" : formatSize(entry.size);
        const draggable = isEditing ? "false" : "true";

        const nameContent = isEditing
          ? `<input class="usb-rename-input" data-path="${safePath}" value="${safeName}" />`
          : `<span class="usb-entry-name" title="${safeName}">${safeName}</span>`;

        return `
          <div
            class="usb-file-row${entry.isDir ? " is-folder" : ""}${isEditing ? " is-editing" : ""}"
            data-path="${safePath}"
            data-name="${safeName}"
            data-is-dir="${entry.isDir}"
            draggable="${draggable}"
          >
            <span class="usb-file-icon">${fileIconSvg(entry.isDir)}</span>
            <span class="usb-file-main">
              ${nameContent}
              <span class="usb-file-meta">${escapeHtml(meta)}</span>
            </span>
            <span class="usb-row-actions">
              <button type="button" data-file-action="rename" title="重命名">重命名</button>
              <button type="button" class="danger" data-file-action="delete" title="删除">删除</button>
            </span>
          </div>
        `;
      })
      .join("");

    const editingInput = this.fileList.querySelector(".usb-rename-input");
    if (editingInput) {
      editingInput.focus();
      const dotIndex = editingInput.value.lastIndexOf(".");
      if (dotIndex > 0) editingInput.setSelectionRange(0, dotIndex);
      else editingInput.select();
    }
  }

  startRename(path) {
    this.editingPath = path;
    this.renderEntries();
  }

  async commitRename(input) {
    if (this.editingPath !== input.dataset.path) return;

    const path = input.dataset.path;
    const newName = input.value.trim();
    this.editingPath = null;

    if (!newName) {
      this.renderEntries();
      return;
    }

    try {
      await invoke("rename_usb_path", { path, newName });
      await this.loadEntries();
    } catch (error) {
      window.alert(String(error?.message || error || "重命名失败"));
      await this.loadEntries();
    }
  }

  async deleteEntry(path, name) {
    const confirmed = await this.requestDeleteConfirm?.(name);
    if (!confirmed) return;

    try {
      await invoke("delete_usb_path", { path });
      await this.loadEntries();
    } catch (error) {
      window.alert(String(error?.message || error || "删除失败"));
    }
  }

  async createFolder() {
    if (!this.currentPath) return;

    try {
      const createdPath = await invoke("create_usb_folder", {
        parent: this.currentPath,
        folderName: null,
      });
      this.editingPath = createdPath;
      await this.loadEntries();
    } catch (error) {
      window.alert(String(error?.message || error || "新建文件夹失败"));
    }
  }

  canDropOn(folderPath) {
    return Boolean(
      this.dragSourcePath &&
        folderPath &&
        this.dragSourcePath !== folderPath &&
        !folderPath.startsWith(`${this.dragSourcePath}\\`)
    );
  }

  clearDropTargets() {
    this.fileList
      ?.querySelectorAll(".is-drop-target")
      .forEach((element) => element.classList.remove("is-drop-target"));
  }

  async moveEntry(sourcePath, destinationPath) {
    if (!sourcePath || !destinationPath || sourcePath === destinationPath) return;

    try {
      await invoke("move_usb_path", { source: sourcePath, destinationDir: destinationPath });
      await this.loadEntries();
    } catch (error) {
      window.alert(String(error?.message || error || "移动失败"));
    }
  }

  async openFile(path) {
    try {
      await invoke("open_usb_file", { path });
    } catch (error) {
      window.alert(String(error?.message || error || "打开失败"));
    }
  }
}
