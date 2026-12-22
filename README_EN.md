<div align="center">

<img src="./src/icons/logo.ico" alt="WBTool Logo" width="148" />

# WBTool

**WBTool | Smart-display-assisted teaching and management software**

[![Release](https://img.shields.io/github/v/release/zzdmdhh/WBTool?label=release&color=2563eb&labelColor=555555)](https://github.com/zzdmdhh/WBTool/releases)
[![Stars](https://img.shields.io/github/stars/zzdmdhh/WBTool?label=stars&color=111827&labelColor=555555&logo=github&logoColor=white)](https://github.com/zzdmdhh/WBTool/stargazers)
[![Last Commit](https://img.shields.io/github/last-commit/zzdmdhh/WBTool?color=22c55e&label=last%20commit)](https://github.com/zzdmdhh/WBTool/commits/main)
[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue.svg)](https://www.gnu.org/licenses/gpl-3.0.html)

<p align="center">

[中文](./README.md) · **English**

</p>

</div>

---

## Introduction

WBTool is a teaching-management tool for classroom smart displays.

The project is built with **Tauri 2 and vanilla HTML/CSS/JavaScript**, without online CDNs, web fonts, or online icons, making it suitable for stable offline teaching environments.

The current version is a test release containing only the temporary scheduling home window, whiteboard module, and settings panel. Schedule and additional teaching-related features will continue to be developed in future versions.

## Features

### Main Control Window

- A full-screen borderless main window remains running as the unified entry point for all modules.
- Displays the text-enabled WBTool logo, blue WBTool title, and version number.
- Provides **Open Whiteboard**, **Open Schedule**, **Settings**, and **Exit Application** entries.
- The schedule entry is currently disabled and shows an “Under development” tooltip on hover.
- Closing the main window closes child windows such as the whiteboard and settings windows and exits the application.

### Whiteboard Window

- The whiteboard runs as an independent full-screen borderless child window; closing it exits only the whiteboard module.
- Supports freehand drawing, stroke smoothing, erasing, and eraser-width adjustment.
- Supports slide-to-clear, multi-page management, previous/next navigation, and a limit of 99 pages.
- Thumbnails are fixed to the right side of the canvas in a single column and stack upward from the bottom for quick page jumping.
- The slogan on the left is displayed according to settings, and its content is maintained centrally in the settings window. Local date and time are displayed in the top-right corner.
- Supports exporting the current page as a PNG and batch-exporting all pages to a selected folder.
- The collapsed menu contains Save as Image, Save as PDF, Save as `.wbwb`, About, and Exit Whiteboard.

### Settings Window

- Settings run in an independent system window and are closed through the native title bar.
- Contains General Settings, Whiteboard Settings, Schedule Settings, and About groups.
- Whiteboard settings provide a slogan visibility switch, slogan content input, and a clock visibility switch.
- Slogan content, slogan visibility, and clock visibility are persisted to the local configuration file.
- The About page is divided into About WBTool, About Whiteboard, and About Schedule, and provides a GitHub project entry.

## Directory Structure

```text
WBTool/
├─ .vscode/
│  └─ extensions.json                  # Recommended VS Code extensions
├─ docs/                               # Static project introduction page resources
│  ├─ index.html                       # Static project introduction page
│  └─ assets/
│     └─ logo.ico                      # WBTool icon used by the introduction page
├─ src/                                # Frontend source directory
│  ├─ index.html                       # Main control window page
│  ├─ whiteboard.html                  # Independent whiteboard window page
│  ├─ settings.html                    # Independent settings window page
│  ├─ icons/                           # Application icon resources
│  │  ├─ logo.ico                      # Main icon with WBTool text
│  │  └─ logo_no_text.ico              # Text-free graphical icon
│  ├─ styles/                          # Window styles
│  │  ├─ base.css                      # Shared variables, reset styles, and base element rules
│  │  ├─ home.css                      # Main window layout, buttons, tooltips, and version label styles
│  │  ├─ whiteboard.css                # Whiteboard canvas, floating controls, panels, and export dialog styles
│  │  └─ settings.css                  # Settings navigation, switches, inputs, and About page styles
│  └─ js/                              # Native JavaScript modules
│     ├─ common/                       # Shared multi-window capabilities
│     │  ├─ exit.js                    # Window close and application exit exports
│     │  ├─ page-ready.js              # Show a window after its first frame is ready
│     │  ├─ settings-store.js          # Settings cache, validation, persistence, and change subscriptions
│     │  └─ tauri-api.js               # Tauri IPC, window, and event API wrappers
│     ├─ home/                         # Main control window scripts
│     │  └─ home-page.js               # Main window button events and module entry points
│     ├─ settings/                     # Settings window scripts
│     │  └─ settings-page.js           # Tabs, slogan and switch persistence, About navigation, and GitHub redirect
│     └─ whiteboard/                   # Whiteboard feature modules
│        ├─ whiteboard-page.js         # Whiteboard window entry and module composition
│        ├─ whiteboard.js              # Canvas, strokes, eraser, pagination, and export rendering core
│        ├─ toolbar.js                 # Tools, pagination, thumbnails, menu, and export interactions
│        ├─ clock.js                   # Local date and real-time clock
│        ├─ slogan.js                  # Read-only whiteboard slogan display and visibility control
│        ├─ exporter.js                # Current-page and multi-page PNG export
│        └─ thumbnails.js              # Single-column thumbnail rendering
├─ src-tauri/                          # Tauri / Rust desktop directory
│  ├─ capabilities/
│  │  └─ default.json                  # Tauri permission configuration for all windows
│  ├─ gen/                             # Tauri-generated schema and permission files
│  ├─ src/
│  │  ├─ main.rs                       # Windows executable entry point
│  │  └─ lib.rs                        # Window lifecycle, IPC commands, wbtool configuration, and file saving
│  ├─ target/                          # Rust build and packaging output directory
│  ├─ .gitignore                       # Rust/Tauri build artifact ignore rules
│  ├─ Cargo.lock                       # Locked Rust dependency versions
│  ├─ Cargo.toml                       # Rust package, dependencies, and release build configuration
│  ├─ build.rs                         # Tauri build script
│  └─ tauri.conf.json                  # Windows, frontend directory, icons, packaging, and security configuration
├─ .gitignore                          # Node, Rust, IDE, and system file ignore rules
├─ CHANGELOG.md                        # Version changelog
├─ README.md                           # Chinese project documentation
├─ README_EN.md                        # English project documentation
├─ THIRD_PARTY_NOTES.md                # Additional project notice file
├─ package-lock.json                   # Locked npm dependency versions
└─ package.json                        # npm scripts and Tauri CLI development dependencies
```

## Configuration File Location

Desktop settings are stored in the current Windows user's application configuration directory:

```text
%APPDATA%\wbtool\settings.json
```

The currently persisted values are:

- Slogan visibility.
- Slogan text content.
- Clock visibility.

## License

This project is licensed under the **GNU General Public License v3.0 (GPL-3.0)**. See the [official GNU license page](https://www.gnu.org/licenses/gpl-3.0.html) for the full text.
