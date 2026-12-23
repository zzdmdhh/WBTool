<div align="center">

<img src="./src/icons/logo_no_text.ico" alt="Logo" width="148" />

# WBTool

**WBTool｜智慧大屏辅助教学、智慧大屏辅助管理软件**

[![Release](https://img.shields.io/github/v/release/zzdmdhh/WBTool?style=flat-square&color=1677FF&logo=github&label=release)](https://github.com/zzdmdhh/WBTool/releases)
[![Stars](https://img.shields.io/github/stars/zzdmdhh/WBTool?style=flat-square&color=FFCC00&label=stars)](https://github.com/zzdmdhh/WBTool/stargazers)
[![Last Commit](https://img.shields.io/github/last-commit/zzdmdhh/WBTool?style=flat-square&color=9254DE&label=last%20commit)](https://github.com/zzdmdhh/WBTool/commits/main)
[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-81B950?style=flat-square)](https://www.gnu.org/licenses/gpl-3.0.html)

<p align="center">

**中文** · [English](./README_EN.md)
### 除中文版，其他版本翻译由AI完成

</p>

</div>

---

## 简介

WBTool 是面向教室智慧大屏的辅助教学管理工具。
项目基于 Tauri 2 + 原生 HTML / CSS / JavaScript 开发,当前版本为测试版本，仅包含临时调度主界面、白板模块与设置面板，后续将持续迭更多功能。

## 功能概览

### 临时主界面

作为程序入口，提供各模块启动、程序退出能力

### 白板模块

支持自由绘制、多页管理、时间与标语展示、图片导出

### 设置与关于模块

自定义白板相关选项，查看项目信息

## 目录结构

```text
WBTool/
├─ .github/
│  └─ workflows/
│     ├─ pages.yml                     # GitHub Pages 文档站部署工作流
│     └─ release.yml                   # Windows x64 MSI 与便携版发布工作流
├─ .vscode/
│  └─ extensions.json                  # VS Code 推荐扩展配置
├─ docs/                               # GitHub Pages 静态文档站
│  ├─ assets/
│  │  └─ logo.ico                      # 文档站图标
│  ├─ CNAME                            # GitHub Pages 自定义域名配置
│  └─ index.html                       # 文档站首页
├─ src/                                # 前端源码目录
│  ├─ icons/                           # 应用图标资源
│  │  ├─ logo.ico                      # 带 WBTool 文字的主图标
│  │  └─ logo_no_text.ico              # 无文字版图形图标
│  ├─ js/                              # 原生 JavaScript 模块
│  │  ├─ common/                       # 多窗口共享能力
│  │  │  ├─ exit.js                    # 窗口关闭与程序退出导出
│  │  │  ├─ page-ready.js              # 首帧渲染完成后的窗口显示控制
│  │  │  ├─ popover.js                 # 悬浮面板互斥、外部点击和 Esc 关闭
│  │  │  ├─ settings-store.js          # 设置归一化、缓存、持久化和变更订阅
│  │  │  └─ tauri-api.js               # Tauri IPC、窗口和事件接口封装
│  │  ├─ home/
│  │  │  └─ home-page.js               # 主窗口入口事件绑定
│  │  ├─ settings/
│  │  │  └─ settings-page.js           # 设置导航、表单保存、关于页和外链交互
│  │  └─ whiteboard/
│  │     ├─ clock.js                   # 本机日期和实时时钟
│  │     ├─ exporter.js                # 当前页 PNG/JPG 与多页 PNG 文件夹导出
│  │     ├─ slogan.js                  # 标语展示和显隐控制
│  │     ├─ thumbnails.js              # 页面缩略图网格渲染
│  │     ├─ toolbar.js                 # 工具栏、菜单、翻页和导出交互
│  │     ├─ whiteboard-page.js         # 白板窗口入口和模块组装
│  │     └─ whiteboard.js              # 笔画数据、橡皮擦、分页和画布合成核心
│  ├─ styles/                          # 各窗口样式
│  │  ├─ base.css                      # 共享变量、重置样式和基础元素规则
│  │  ├─ home.css                      # 主调度窗口样式
│  │  ├─ settings.css                  # 设置与关于窗口样式
│  │  └─ whiteboard.css                # 白板画布、控件、面板和菜单样式
│  ├─ index.html                       # 主调度窗口页面
│  ├─ settings.html                    # 设置与关于窗口页面
│  └─ whiteboard.html                  # 白板窗口页面
├─ src-tauri/                          # Tauri / Rust 桌面端目录
│  ├─ capabilities/
│  │  └─ default.json                  # Tauri 窗口权限配置
│  ├─ src/
│  │  ├─ lib.rs                        # 窗口生命周期、IPC 命令、配置和文件导出
│  │  └─ main.rs                       # Windows 可执行程序入口
│  ├─ .gitignore                       # Rust/Tauri 构建产物忽略规则
│  ├─ build.rs                         # Tauri 构建脚本
│  ├─ Cargo.lock                       # Rust 依赖版本锁定文件
│  ├─ Cargo.toml                       # Rust 包、依赖和构建配置
│  └─ tauri.conf.json                  # 窗口、前端资源、图标和打包配置
├─ .gitignore                          # Node、Rust、IDE 和系统文件忽略规则
├─ CHANGELOG.md                        # 中英文版本更新日志
├─ LICENSE                             # GPL-3.0 开源许可证
├─ package-lock.json                   # npm 依赖版本锁定文件
├─ package.json                        # npm 脚本和前端开发依赖
├─ README.md                           # 中文项目说明
└─ README_EN.md                        # 英文项目说明
```

## 配置文件位置

此项目json配置文件保存在如下目录中：

```text
%APPDATA%\wbtool\settings.json
```

## 许可证

本项目采用 **GNU General Public License v3.0（GPL-3.0）**。完整协议见 [GNU 官方许可证页面](https://www.gnu.org/licenses/gpl-3.0.html)。
