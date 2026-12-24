<div align="center">

<img src="./src/icons/logo_no_text.ico" alt="Logo" width="148" />

# WBTool

**WBTool | Smart-display-assisted teaching and management software**

[![Release](https://img.shields.io/github/v/release/zzdmdhh/WBTool?style=flat-square&color=1677FF&logo=github&label=release)](https://github.com/zzdmdhh/WBTool/releases)
[![Stars](https://img.shields.io/github/stars/zzdmdhh/WBTool?style=flat-square&color=FFCC00&label=stars)](https://github.com/zzdmdhh/WBTool/stargazers)
[![Last Commit](https://img.shields.io/github/last-commit/zzdmdhh/WBTool?style=flat-square&color=9254DE&label=last%20commit)](https://github.com/zzdmdhh/WBTool/commits/main)
[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-81B950?style=flat-square)](https://www.gnu.org/licenses/gpl-3.0.html)

<p align="center">

[中文](./README.md) · **English**

</p>

</div>

---

## Introduction

WBTool is an auxiliary teaching and management tool for classroom smart displays.
The project is developed with Tauri 2 and vanilla HTML/CSS/JavaScript. The current version is Alpha 0.2.0 and includes an adaptive main interface, a whiteboard module, an attached schedule bar, and a Settings & About window. More features will be added through continued iteration.

## Feature Overview

### Main Interface

The main interface is the control center of the application. It provides entries to the whiteboard, schedule, and Settings & About, as well as an action to exit the program. It uses an adaptive card layout and allows the desktop-icon, smart-information, and USB-drive areas to be shown or hidden independently. The smart-information area is currently a placeholder for future development, while the USB-drive area detects removable disks through system APIs.

### Whiteboard Module

The whiteboard module supports free drawing, stroke-level undo and redo, multi-page management, slogan and clock display, image and vector PDF export, and `.wbwb` project import and export.

### Schedule Module

The schedule currently uses a borderless top-attached bar as its prototype window, and its course data is stored in a local JSON file.

### Settings & About Module

The settings window is organized into General Settings, Main Interface Settings, Whiteboard Settings, Schedule Settings, and Annotation Module Settings. Main Interface Settings control desktop icons, smart-information notifications, and USB detection. The Annotation module and About page currently remain as "under development" placeholders.

## Directory Structure

```text
WBTool/
├─ .github/
│  └─ workflows/
│     ├─ build_windows_release.yml     # Windows x64 NSIS installer and portable release workflow
│     └─ deploy-github-pages.yml       # GitHub Pages documentation deployment workflow
├─ docs/                               # Static GitHub Pages documentation site
│  ├─ assets/
│  │  └─ logo.ico                      # Documentation site icon
│  ├─ CNAME                            # GitHub Pages custom domain configuration
│  └─ index.html                       # Documentation site homepage
├─ src/                                # Frontend source directory
│  ├─ icons/                           # Application icon assets
│  │  ├─ logo.ico                      # Main icon with WBTool text
│  │  └─ logo_no_text.ico              # Text-free graphic icon
│  ├─ js/                              # Vanilla JavaScript modules
│  │  ├─ common/                       # Shared multi-window capabilities
│  │  │  ├─ exit.js                    # Window-close and application-exit exports
│  │  │  ├─ page-ready.js              # Window display control after the first frame is rendered
│  │  │  ├─ popover.js                 # Mutually exclusive popovers, outside-click dismissal, and Escape closing
│  │  │  ├─ settings-store.js          # Settings normalization, caching, persistence, and change subscriptions
│  │  │  └─ tauri-api.js               # Tauri IPC, window, and event API wrappers
│  │  ├─ home/
│  │  │  └─ home-page.js               # Main interface entry, adaptive areas, and USB detection
│  │  ├─ schedule/
│  │  │  ├─ schedule-page.js           # Schedule attached-bar window entry
│  │  │  └─ schedule-store.js          # Schedule JSON data read/write operations
│  │  ├─ settings/
│  │  │  └─ settings-page.js           # Settings navigation, main switches, and whiteboard form persistence
│  │  └─ whiteboard/
│  │     ├─ clock.js                   # Local date and real-time clock
│  │     ├─ exporter.js                # High-resolution image and multi-page image export
│  │     ├─ pdf-exporter.js            # Vector PDF drawing-command export
│  │     ├─ project-file.js            # .wbwb parsing, serialization, and import replacement
│  │     ├─ slogan.js                  # Slogan display and visibility control
│  │     ├─ thumbnails.js              # Page thumbnail grid rendering
│  │     ├─ toolbar.js                 # Toolbar, menus, pagination, and export interactions
│  │     ├─ whiteboard-page.js         # Whiteboard window entry and module composition
│  │     └─ whiteboard.js              # Stroke data, undo/redo, eraser, pagination, and canvas composition core
│  ├─ styles/                          # Styles for each window
│  │  ├─ base.css                      # Shared variables, style reset, and base element rules
│  │  ├─ home.css                      # Adaptive card-based main interface styles
│  │  ├─ schedule.css                  # Top-attached schedule bar styles
│  │  ├─ settings.css                  # Settings and About window styles
│  │  └─ whiteboard.css                # Whiteboard canvas, controls, panels, and menu styles
│  ├─ vendor/
│  │  └─ jspdf.umd.min.js              # Local jsPDF dependency; no CDN is used
│  ├─ index.html                       # Main interface page
│  ├─ schedule.html                    # Attached schedule bar page
│  ├─ settings.html                    # Settings and About window page
│  └─ whiteboard.html                  # Whiteboard window page
├─ src-tauri/                          # Tauri / Rust desktop directory
│  ├─ capabilities/
│  │  └─ default.json                  # Tauri window permission configuration
│  ├─ src/
│  │  ├─ lib.rs                        # Multi-window management, system APIs, IPC commands, configuration, and file export
│  │  └─ main.rs                       # Windows executable entry point
│  ├─ windows/                         # Additional Windows installer license and readme files
│  ├─ .gitignore                       # Rust/Tauri build artifact ignore rules
│  ├─ build.rs                         # Tauri build script
│  ├─ Cargo.lock                       # Locked Rust dependency versions
│  ├─ Cargo.toml                       # Rust package, dependencies, and build configuration
│  └─ tauri.conf.json                  # Windows, frontend assets, icons, and packaging configuration
├─ .gitignore                          # Ignore rules for Node, Rust, IDE, and system files
├─ CHANGELOG.md                        # Chinese and English release changelog
├─ LICENSE                             # GPL-3.0 open-source license
├─ package-lock.json                   # Locked npm dependency versions
├─ package.json                        # npm scripts and frontend development dependencies
├─ README.md                           # Chinese project documentation
└─ README_EN.md                        # English project documentation
```

## Configuration File Location

The local JSON data files of this project are saved in the following directory:

```text
%APPDATA%\wbtool\settings.json
%APPDATA%\wbtool\schedule.json
```

`settings.json` stores settings for the main interface, whiteboard, and other modules, while `schedule.json` stores schedule data.

## License

This project is licensed under the **GNU General Public License v3.0 (GPL-3.0)**. For the full agreement, see the [official GNU license page](https://www.gnu.org/licenses/gpl-3.0.html).
