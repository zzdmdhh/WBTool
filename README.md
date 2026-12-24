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

</p>

</div>

---

## 简介

WBTool 是一款面向教室智慧大屏的离线辅助教学与管理工具，基于 Tauri 2、Rust 和原生 HTML / CSS / JavaScript 开发，不使用前端框架、CDN、在线字体或在线图标。

当前 Alpha 0.2.0 已形成主界面调度、白板、课程表原型、设置、桌面图标和 U 盘文件管理等本地能力。课程表编辑、天气数据、批注模块和智慧信息等功能仍在开发中，部分页面以原型或占位形式提供。

## 功能概览

### 主界面

主界面是程序的调度中心，采用自适应卡片布局；底部提供白板、课程表、批注模块占位、设置与关于、退出程序入口。

- 桌面图标区域合并展示当前用户桌面、公共桌面中的真实文件，以及系统桌面实际启用的虚拟图标；不固定枚举全部 Shell 项目。
- 智慧信息区域当前显示“正在开发中”。
- U 盘区域支持可移动磁盘检测、端口识别、接入提醒，以及 U 盘文件浏览、打开、新建、重命名、永久删除和拖拽移动。
- 桌面图标、智慧信息和 U 盘检测区域可在主界面设置中独立显示或隐藏。

### 白板模块

白板模块支持鼠标和触控笔自由绘制，主要能力包括：

- 画笔、橡皮擦、颜色和粗细调节，以及滑动清屏。
- 按单条笔画执行撤销和重做，每页维护独立的重做栈。
- 多页管理、页码跳转和页面缩略图导航，页数上限为 128 页。
- 自定义标语、本机日期和实时时间，并可调节字号与颜色。
- 导出当前页或批量页面图片、当前页矢量 PDF。
- 导入和导出 `.wbwb` 工程文件，完整保存页序、笔画顺序、颜色、粗细和坐标。

### 课程表模块

课程表当前为顶部吸附式原型窗口，从左到右展示日期时间、当天课程简称和天气预留区域。

- 课程数据保存在本地 `schedule.json`。
- 当前课程或午休时段会展开详情条，显示课程状态、上下课时间和剩余时间。
- 点击课程简称可查看对应课程信息。
- 天气能力已预留本地接口，具体数据 API 将在后续接入。
- 当前版本暂未提供课程可视化编辑界面。

### 设置与关于模块

设置窗口包含通用设置、主界面设置、白板设置、课程表设置和批注模块设置。

- 主界面设置可控制桌面图标、智慧信息和 U 盘检测，并维护 USB 端口名称与使用规则。
- 白板设置可配置标语、时间的开关、内容、字号和颜色。
- 主界面和白板设置支持按栏目恢复默认值；暂无配置项的栏目禁用重置按钮。
- 通用设置、课程表设置和批注模块设置当前显示“正在开发中”。
- 原拆分的关于页面已合并为单一“关于 WBTool”页面。

## 当前版本限制

- 当前版本为 Alpha 测试版本，部分功能和交互仍可能调整。
- 课程表、批注模块、智慧信息和天气服务尚未完成，不保证所有入口均有完整业务逻辑。
- USB 端口禁止规则目前用于接入提醒，不会从系统层面禁用 U 盘。
- 桌面图标枚举、U 盘管理和安装器主要面向 Windows x64 环境。
- 程序优先保证离线可用，仅后续自动更新等明确需要联网的模块会访问网络。

## 目录结构

```text
WBTool/
├─ .github/
│  └─ workflows/
│     ├─ build-windows-release.yml     # 手动触发的 Windows x64 NSIS 发布工作流
│     └─ deploy-github-pages.yml      # 手动触发的 GitHub Pages 部署工作流
├─ docs/                               # GitHub Pages 静态文档站
│  ├─ assets/
│  │  ├─ css/style.css                 # 文档站样式和深浅色主题
│  │  ├─ js/theme.js                   # 主题初始化与切换
│  │  ├─ logo.ico                      # 带 WBTool 文字的站点图标
│  │  └─ logo_no_text.ico              # 无文字版图形图标
│  ├─ changelog.html                   # 官网更新日志页
│  ├─ CNAME                            # GitHub Pages 自定义域名
│  ├─ docs.html                        # 官网说明文档页
│  └─ index.html                       # 官网首页
├─ src/                                # 桌面端前端源码
│  ├─ icons/                           # 应用图标资源
│  │  ├─ logo.ico                      # 带 WBTool 文字的主图标
│  │  └─ logo_no_text.ico              # 无文字版图形图标
│  ├─ js/                              # 原生 JavaScript 模块
│  │  ├─ common/                       # 多窗口共享能力
│  │  │  ├─ exit.js                    # 窗口关闭与程序退出
│  │  │  ├─ html.js                    # HTML 转义工具
│  │  │  ├─ page-ready.js              # 首帧渲染后的窗口显示控制
│  │  │  ├─ popover.js                 # 浮层互斥、外部点击和 Esc 关闭
│  │  │  ├─ settings-store.js          # 设置归一化、缓存、持久化和订阅
│  │  │  └─ tauri-api.js               # Tauri IPC、事件和窗口接口封装
│  │  ├─ home/                         # 主界面模块
│  │  │  ├─ home-page.js               # 桌面图标、U盘状态和模块入口
│  │  │  └─ usb-file-manager.js        # U 盘浏览与文件操作界面
│  │  ├─ schedule/                     # 课程表模块
│  │  │  ├─ schedule-page.js           # 日期、课程条和详情交互
│  │  │  ├─ schedule-store.js          # 课程表 JSON 数据读写
│  │  │  └─ weather-service.js         # 天气数据接口预留
│  │  ├─ settings/
│  │  │  └─ settings-page.js           # 设置导航、表单、USB 规则和分页重置
│  │  └─ whiteboard/                   # 白板模块
│  │     ├─ clock.js                   # 本机日期和实时时钟
│  │     ├─ exporter.js                # 高清图片和批量图片导出
│  │     ├─ pdf-exporter.js            # 矢量 PDF 绘制指令导出
│  │     ├─ project-file.js            # .wbwb 工程解析、序列化和导入替换
│  │     ├─ slogan.js                  # 标语展示和显隐控制
│  │     ├─ thumbnails.js              # 页面缩略图导航
│  │     ├─ toolbar.js                 # 工具栏、菜单、翻页和导出交互
│  │     ├─ whiteboard-page.js         # 白板窗口入口和模块组装
│  │     └─ whiteboard.js              # 笔画、撤销重做、橡皮擦、分页和画布合成
│  ├─ styles/                          # 各窗口样式
│  │  ├─ base.css                      # 共享变量、重置样式和基础元素
│  │  ├─ home.css                      # 主界面样式
│  │  ├─ schedule.css                  # 课程表顶部条和详情条样式
│  │  ├─ settings.css                  # 设置与关于窗口样式
│  │  └─ whiteboard.css                # 白板画布、控件、面板和菜单样式
│  ├─ vendor/
│  │  └─ jspdf.umd.min.js              # 本地 jsPDF，不使用 CDN
│  ├─ index.html                       # 主界面页面
│  ├─ schedule.html                    # 课程表页面
│  ├─ settings.html                    # 设置与关于页面
│  └─ whiteboard.html                  # 白板窗口页面
├─ src-tauri/                          # Tauri / Rust 桌面端
│  ├─ capabilities/
│  │  └─ default.json                  # Tauri 权限配置
│  ├─ installer/
│  │  └─ installer-hooks.nsh           # NSIS 中文完成页和安装后动作
│  ├─ src/
│  │  ├─ app_actions.rs                # 外部链接和原生确认弹窗
│  │  ├─ app_settings.rs               # settings.json 结构与读写
│  │  ├─ desktop.rs                    # 桌面图标枚举、过滤和图标提取
│  │  ├─ desktop_commands.rs           # 桌面相关 Tauri 命令
│  │  ├─ export_files.rs               # 保存对话框、图片/PDF/工程文件写入
│  │  ├─ external_apps.rs              # 外部程序和桌面项目打开逻辑
│  │  ├─ lib.rs                        # Tauri 入口、插件、命令和窗口事件
│  │  ├─ main.rs                       # Windows 可执行程序入口
│  │  ├─ removable_drives.rs           # 可移动磁盘检测
│  │  ├─ schedule_data.rs              # schedule.json 结构与读写
│  │  ├─ storage.rs                    # 本机应用数据目录定位
│  │  ├─ usb_file_commands.rs          # U 盘文件管理 Tauri 命令
│  │  ├─ usb_files.rs                  # U 盘文件和目录操作
│  │  ├─ usb_ports.rs                  # USB 端口登记和规则配置
│  │  └─ window_manager.rs             # 主窗口、子窗口和课程表尺寸控制
│  ├─ .gitignore                       # Rust/Tauri 生成文件忽略规则
│  ├─ build.rs                         # Tauri 构建脚本
│  ├─ Cargo.lock                       # Rust 依赖版本锁定
│  ├─ Cargo.toml                       # Rust 包、依赖和发布配置
│  └─ tauri.conf.json                  # 窗口、前端资源、NSIS 和打包配置
├─ .gitignore                          # Node、Rust、IDE 和系统文件忽略规则
├─ CHANGELOG.md                        # 中英文更新日志
├─ LICENSE                             # GPL-3.0 开源许可证
├─ package-lock.json                   # npm 依赖版本锁定
├─ package.json                        # npm 脚本和前端依赖
├─ README.md                           # 中文项目说明
└─ README_EN.md                        # 英文项目说明
```

`node_modules/`、`src-tauri/target/` 和 `src-tauri/gen/schemas/` 属于依赖、编译或自动生成内容，未列入源码目录树。

## 配置文件位置

程序配置和本地数据统一保存在当前 Windows 用户的：

```text
%APPDATA%\wbtool\
```

主要文件包括：

```text
%APPDATA%\wbtool\settings.json
%APPDATA%\wbtool\schedule.json
```

- `settings.json`：主界面开关、白板标语与时间样式、USB 端口和规则等设置。
- `schedule.json`：课程表课程、作息段和星期安排等数据。

旧版本若存在 `%APPDATA%\com.wbtool.app\settings.json`，读取设置时会尝试迁移到新目录。

## 许可证

本项目采用 **GNU General Public License v3.0（GPL-3.0）**。完整协议见 [GNU 官方许可证页面](https://www.gnu.org/licenses/gpl-3.0.html)。
