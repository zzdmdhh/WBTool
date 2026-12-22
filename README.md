<div align="center">

<img src="./src/icons/logo.ico" alt="WBTool Logo" width="148" />

# WBTool

**WBTool｜智慧大屏辅助教学、智慧大屏辅助管理软件**

[![Release](https://img.shields.io/github/v/release/zzdmdhh/WBTool?label=release&color=2563eb&labelColor=555555)](https://github.com/zzdmdhh/WBTool/releases)
[![Stars](https://img.shields.io/github/stars/zzdmdhh/WBTool?label=stars&color=111827&labelColor=555555&logo=github&logoColor=white)](https://github.com/zzdmdhh/WBTool/stargazers)
[![Last Commit](https://img.shields.io/github/last-commit/zzdmdhh/WBTool?color=22c55e&label=last%20commit)](https://github.com/zzdmdhh/WBTool/commits/main)
[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue.svg)](https://www.gnu.org/licenses/gpl-3.0.html)

<p align="center">

**中文** · [English](./README_EN.md)

</p>

</div>

---

## 简介

WBTool 是面向教室智慧大屏的辅助教学管理工具。
项目基于 Tauri 2 + 原生 HTML / CSS / JavaScript 开发，不依赖在线 CDN、在线字体与在线图标，适配离线稳定的教学环境。
当前版本为测试版本，仅包含临时调度主界面、白板模块与设置面板，后续将持续迭代课程表等更多教学相关功能。

## 功能概览

### 主调度窗口

- 全屏无边框主窗口常驻运行，作为各功能模块的统一入口。
- 展示带 WBTool 文字的项目 Logo、蓝色 WBTool 标题和版本号。
- 提供【打开白板】【打开课程表】【设置】【退出程序】入口。
- 课程表入口当前禁用，并在悬停时提示“正在开发中”。
- 主窗口关闭时会同步关闭白板、设置等子窗口并结束应用。

### 白板窗口

- 白板以独立全屏无边框子窗口运行，关闭白板窗口只退出白板模块。
- 支持自由绘制、笔迹平滑、橡皮擦和橡皮擦粗细调节。
- 支持滑动清屏、多页面管理、上下页切换和最多 99 页限制。
- 缩略图固定在画布右侧，以单列从底部向上排列，支持点击快速跳转。
- 左侧标语按设置显示，标语内容统一在设置界面维护；右上角显示本机日期和实时时间。
- 支持导出当前页 PNG，也支持选择文件夹批量导出全部页面。
- 折叠菜单包含保存图片、保存 PDF、保存 `.wbwb`、关于和退出白板。

### 设置窗口

- 设置以独立系统窗口运行，使用原生标题栏关闭。
- 包含通用设置、白板设置、课程表设置和关于分组。
- 白板设置支持标语显示开关、标语内容输入和时间显示开关。
- 标语内容与显示状态、时间状态一起持久化到本地配置文件。
- 关于页分为“关于 WBTool”“关于白板”“关于课程表”，并提供 GitHub 项目入口。

## 目录结构

```text
WBTool/
├─ .vscode/
│  └─ extensions.json                  # VS Code 推荐扩展配置
├─ docs/                               # 静态项目介绍页资源
│  ├─ index.html                       # 静态项目介绍页面
│  └─ assets/
│     └─ logo.ico                      # 介绍页使用的 WBTool 图标
├─ src/                                # 前端源码目录
│  ├─ index.html                       # 主调度窗口页面
│  ├─ whiteboard.html                   # 白板独立窗口页面
│  ├─ settings.html                    # 设置独立窗口页面
│  ├─ icons/                           # 应用图标资源目录
│  │  ├─ logo.ico                      # 带 WBTool 文字的主图标
│  │  └─ logo_no_text.ico              # 无文字版图形图标
│  ├─ styles/                          # 各窗口样式
│  │  ├─ base.css                      # 共享变量、重置样式和基础元素规则
│  │  ├─ home.css                      # 主调度窗口布局、按钮、提示和版本号样式
│  │  ├─ whiteboard.css                # 白板画布、悬浮控件、面板和导出弹窗样式
│  │  └─ settings.css                  # 设置导航、开关、表单和关于页样式
│  └─ js/                              # 原生 JavaScript 模块
│     ├─ common/                       # 多窗口共享能力
│     │  ├─ exit.js                    # 窗口关闭与程序退出能力导出
│     │  ├─ page-ready.js              # 首帧完成后显示当前窗口
│     │  ├─ settings-store.js          # 设置缓存、校验、持久化和变更订阅
│     │  └─ tauri-api.js               # Tauri IPC、窗口和事件接口封装
│     ├─ home/                         # 主调度窗口脚本
│     │  └─ home-page.js               # 主窗口按钮事件和模块入口
│     ├─ settings/                     # 设置窗口脚本
│     │  └─ settings-page.js           # 标签切换、标语与开关保存、关于导航和 GitHub 跳转
│     └─ whiteboard/                   # 白板功能模块
│        ├─ whiteboard-page.js         # 白板窗口入口和模块组装
│        ├─ whiteboard.js              # 画布、笔迹、橡皮擦、分页和导出渲染核心
│        ├─ toolbar.js                 # 工具面板、翻页、缩略图、菜单和导出交互
│        ├─ clock.js                   # 本机日期与实时时钟
│        ├─ slogan.js                  # 白板标语只读展示和显隐控制
│        ├─ exporter.js                # 当前页与多页 PNG 导出
│        └─ thumbnails.js              # 页面缩略图网格渲染
├─ src-tauri/                          # Tauri / Rust 桌面端目录
│  ├─ capabilities/
│  │  └─ default.json                  # 所有窗口的 Tauri 权限配置
│  ├─ gen/                             # Tauri 自动生成的 schema 和权限文件
│  ├─ src/
│  │  ├─ main.rs                       # Windows 可执行程序入口
│  │  └─ lib.rs                        # 多窗口生命周期、IPC 命令、wbtool 配置和文件保存
│  ├─ target/                          # Rust 编译和打包产物目录
│  ├─ .gitignore                       # Rust/Tauri 构建产物忽略规则
│  ├─ Cargo.lock                       # Rust 依赖版本锁定文件
│  ├─ Cargo.toml                       # Rust 包、依赖和 release 构建配置
│  ├─ build.rs                         # Tauri 构建脚本
│  └─ tauri.conf.json                  # 窗口、前端目录、图标、打包和安全配置
├─ .gitignore                          # Node、Rust、IDE 和系统文件忽略规则
├─ CHANGELOG.md                        # 版本更新日志
├─ README.md                           # 中文项目说明
├─ README_EN.md                        # 英文项目说明
├─ THIRD_PARTY_NOTES.md                # 项目附加说明文件
├─ package-lock.json                   # npm 依赖版本锁定文件
└─ package.json                        # npm 脚本和 Tauri CLI 开发依赖
```

## 配置文件位置

桌面端设置保存在当前 Windows 用户的应用配置目录：

```text
%APPDATA%\wbtool\settings.json
```

当前持久化内容包括：

- 标语显示状态。
- 标语文字内容。
- 时间显示状态。

## 许可证

本项目采用 **GNU General Public License v3.0（GPL-3.0）**。完整协议见 [GNU 官方许可证页面](https://www.gnu.org/licenses/gpl-3.0.html)。
