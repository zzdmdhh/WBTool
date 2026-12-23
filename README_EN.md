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
The project is developed with Tauri 2 and vanilla HTML/CSS/JavaScript. The current version is a test release containing only the temporary main control interface, whiteboard module, and settings panel. More features will be added through continued iteration.

## Feature Overview

### Temporary Main Interface

Serves as the program entry point and provides the ability to launch each module and exit the program.

### Whiteboard Module

Serves as the program entry point and provides the ability to launch each module and exit the program.

### Settings & About Module

Customize whiteboard-related options and view project information.

## Directory Structure

```text
WBTool/
├─ .github/
│  └─ workflows/
│     ├─ pages.yml                     # GitHub Pages documentation site deployment workflow
│     └─ release.yml                   # Windows x64 MSI and portable release workflow
├─ .vscode/
│  └─ extensions.json                  # Recommended VS Code extensions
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
│  │  │  └─ home-page.js               # Main window entry event bindings
│  │  ├─ settings/
│  │  │  └─ settings-page.js           # Settings navigation, form saving, About page, and external-link interactions
│  │  └─ whiteboard/
│  │     ├─ clock.js                   # Local date and real-time clock
│  │     ├─ exporter.js                # Current-page PNG/JPG and multi-page PNG folder export
│  │     ├─ slogan.js                  # Slogan display and visibility control
│  │     ├─ thumbnails.js              # Page thumbnail grid rendering
│  │     ├─ toolbar.js                 # Toolbar, menus, pagination, and export interactions
│  │     ├─ whiteboard-page.js         # Whiteboard window entry and module composition
│  │     └─ whiteboard.js              # Core stroke data, eraser, pagination, and canvas composition logic
│  ├─ styles/                          # Styles for each window
│  │  ├─ base.css                      # Shared variables, style reset, and base element rules
│  │  ├─ home.css                      # Main control window styles
│  │  ├─ settings.css                  # Settings and About window styles
│  │  └─ whiteboard.css                # Whiteboard canvas, controls, panels, and menu styles
│  ├─ index.html                       # Main control window page
│  ├─ settings.html                    # Settings and About window page
│  └─ whiteboard.html                  # Whiteboard window page
├─ src-tauri/                          # Tauri / Rust desktop directory
│  ├─ capabilities/
│  │  └─ default.json                  # Tauri window permission configuration
│  ├─ src/
│  │  ├─ lib.rs                        # Window lifecycle, IPC commands, configuration, and file export
│  │  └─ main.rs                       # Windows executable entry point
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

The JSON configuration file of this project is saved in the following directory:

```text
%APPDATA%\wbtool\settings.json
```

## License

This project is licensed under the **GNU General Public License v3.0 (GPL-3.0)**. For the full agreement, see the [official GNU license page](https://www.gnu.org/licenses/gpl-3.0.html).
