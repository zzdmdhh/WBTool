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

WBTool is an offline auxiliary teaching and management tool for classroom smart displays. It is built with Tauri 2, Rust, and vanilla HTML/CSS/JavaScript, without a frontend framework, CDN resources, online fonts, or online icons.

In Alpha 0.2.0, the project provides local capabilities for main-window navigation, a whiteboard, a schedule prototype, settings, desktop icons, and USB file management. Schedule editing, weather data, annotation, and smart information are still under development, and some pages are currently prototypes or placeholders.

## Feature Overview

### Main Interface

The main interface is the application's control center and uses an adaptive card layout. Its bottom bar provides entries for the whiteboard, schedule, a disabled annotation-module placeholder, Settings & About, and exiting the program.

- The desktop-icon area combines real files from the current user's desktop and the public desktop with virtual icons explicitly enabled by the system; it no longer renders every Shell item as a fixed list.
- The smart-information area currently displays an "under development" message.
- The USB area supports removable-drive detection, port identification, insertion reminders, browsing, opening, creation, renaming, permanent deletion, and drag-and-drop moving of USB files.
- Desktop icons, smart information, and USB detection can be shown or hidden independently in Main Interface Settings.

### Whiteboard Module

The whiteboard supports free drawing with mouse or stylus input. Its main capabilities include:

- Pen and eraser tools, color and width adjustment, and slide-to-clear.
- Undo and redo for individual strokes, with an independent redo stack for each page.
- Multi-page management, page jumping, and thumbnail navigation, with support for up to 128 pages.
- Custom slogans, the local date, and a real-time clock, with adjustable font sizes and colors.
- Exporting the current page or multiple pages as images and exporting the current page as a vector PDF.
- Importing and exporting `.wbwb` project files while preserving page order, stroke order, colors, widths, and coordinates.

### Schedule Module

The schedule is currently a top-attached prototype bar that displays the date and time, abbreviations of the day's courses, and a reserved weather area from left to right.

- Course data is stored locally in `schedule.json`.
- During a current course or lunch break, a detail bar expands automatically to show the status, start/end times, and remaining time.
- Clicking a course abbreviation shows information for that course.
- A local interface is reserved for weather data; the actual weather API will be integrated later.
- A visual course editor is not available in this version.

### Settings and About Module

The settings window contains General Settings, Main Interface Settings, Whiteboard Settings, Schedule Settings, and Annotation Module Settings.

- Main Interface Settings control desktop icons, smart information, USB detection, USB port names, and port rules.
- Whiteboard Settings control slogan and clock visibility, content, font sizes, and colors.
- Main Interface and Whiteboard settings support resetting their own sections to defaults; reset buttons are disabled for sections without configurable options.
- General Settings, Schedule Settings, and Annotation Module Settings currently display an "under development" message.
- The previously separated About pages have been merged into a single "About WBTool" page.

## Current Limitations

- This is an Alpha release, so some features and interactions may still change.
- The schedule, annotation module, smart information, and weather service are incomplete, and not every entry has full business logic.
- USB block rules currently provide insertion reminders and do not disable USB drives at the operating-system level.
- Desktop-icon enumeration, USB management, and the installer are primarily intended for Windows x64.
- The application is designed to work offline. Only explicitly network-dependent features, such as the future updater, may access the network.

## Directory Structure

```text
WBTool/
├─ .github/
│  └─ workflows/
│     ├─ build-windows-release.yml     # Manual Windows x64 NSIS release workflow
│     └─ deploy-github-pages.yml      # Manual GitHub Pages deployment workflow
├─ docs/                               # Static GitHub Pages documentation site
│  ├─ assets/
│  │  ├─ css/style.css                 # Site styles and light/dark themes
│  │  ├─ js/theme.js                   # Theme initialization and switching
│  │  ├─ logo.ico                      # Site icon with WBTool text
│  │  └─ logo_no_text.ico              # Text-free graphic icon
│  ├─ changelog.html                   # Website changelog page
│  ├─ CNAME                            # Custom GitHub Pages domain
│  ├─ docs.html                        # Website documentation page
│  └─ index.html                       # Website homepage
├─ src/                                # Desktop frontend source directory
│  ├─ icons/                           # Application icon assets
│  │  ├─ logo.ico                      # Main icon with WBTool text
│  │  └─ logo_no_text.ico              # Text-free graphic icon
│  ├─ js/                              # Vanilla JavaScript modules
│  │  ├─ common/                       # Shared multi-window capabilities
│  │  │  ├─ exit.js                    # Window closing and application exit
│  │  │  ├─ html.js                    # HTML escaping utilities
│  │  │  ├─ page-ready.js              # Window display after the first rendered frame
│  │  │  ├─ popover.js                 # Popover exclusivity, outside clicks, and Escape closing
│  │  │  ├─ settings-store.js          # Settings normalization, caching, persistence, and subscriptions
│  │  │  └─ tauri-api.js               # Tauri IPC, event, and window API wrappers
│  │  ├─ home/                         # Main interface modules
│  │  │  ├─ home-page.js               # Desktop icons, USB status, and module entries
│  │  │  └─ usb-file-manager.js        # USB browsing and file-operation interface
│  │  ├─ schedule/                     # Schedule module
│  │  │  ├─ schedule-page.js           # Date, course strip, and detail interactions
│  │  │  ├─ schedule-store.js          # Schedule JSON data read/write operations
│  │  │  └─ weather-service.js         # Reserved weather data interface
│  │  ├─ settings/
│  │  │  └─ settings-page.js           # Navigation, forms, USB rules, and section reset
│  │  └─ whiteboard/                   # Whiteboard module
│  │     ├─ clock.js                   # Local date and real-time clock
│  │     ├─ exporter.js                # High-resolution and batch image export
│  │     ├─ pdf-exporter.js            # Vector PDF drawing-command export
│  │     ├─ project-file.js            # .wbwb parsing, serialization, and import replacement
│  │     ├─ slogan.js                  # Slogan display and visibility control
│  │     ├─ thumbnails.js              # Page thumbnail navigation
│  │     ├─ toolbar.js                 # Toolbar, menus, pagination, and export interactions
│  │     ├─ whiteboard-page.js         # Whiteboard window entry and module composition
│  │     └─ whiteboard.js              # Strokes, undo/redo, eraser, pagination, and canvas composition
│  ├─ styles/                          # Styles for each window
│  │  ├─ base.css                      # Shared variables, reset styles, and base elements
│  │  ├─ home.css                      # Main interface styles
│  │  ├─ schedule.css                  # Schedule top bar and detail bar styles
│  │  ├─ settings.css                  # Settings and About window styles
│  │  └─ whiteboard.css                # Whiteboard canvas, controls, panels, and menu styles
│  ├─ vendor/
│  │  └─ jspdf.umd.min.js              # Local jsPDF dependency; no CDN is used
│  ├─ index.html                       # Main interface page
│  ├─ schedule.html                    # Schedule page
│  ├─ settings.html                    # Settings and About page
│  └─ whiteboard.html                  # Whiteboard window page
├─ src-tauri/                          # Tauri / Rust desktop directory
│  ├─ capabilities/
│  │  └─ default.json                  # Tauri permissions
│  ├─ installer/
│  │  └─ installer-hooks.nsh           # Chinese NSIS finish page and post-install actions
│  ├─ src/
│  │  ├─ app_actions.rs                # External links and native confirmation dialogs
│  │  ├─ app_settings.rs               # settings.json structure and persistence
│  │  ├─ desktop.rs                    # Desktop icon enumeration, filtering, and extraction
│  │  ├─ desktop_commands.rs           # Desktop-related Tauri commands
│  │  ├─ export_files.rs               # Save dialogs and image/PDF/project file writing
│  │  ├─ external_apps.rs              # External applications and desktop-item opening
│  │  ├─ lib.rs                        # Tauri entry, plugins, commands, and window events
│  │  ├─ main.rs                       # Windows executable entry point
│  │  ├─ removable_drives.rs           # Removable-drive detection
│  │  ├─ schedule_data.rs              # schedule.json structure and persistence
│  │  ├─ storage.rs                    # Local application-data directory resolution
│  │  ├─ usb_file_commands.rs          # USB file-management Tauri commands
│  │  ├─ usb_files.rs                  # USB file and directory operations
│  │  ├─ usb_ports.rs                  # USB port registration and rule configuration
│  │  └─ window_manager.rs             # Main window, child windows, and schedule sizing
│  ├─ .gitignore                       # Ignore rules for generated Rust/Tauri files
│  ├─ build.rs                         # Tauri build script
│  ├─ Cargo.lock                       # Locked Rust dependency versions
│  ├─ Cargo.toml                       # Rust package, dependencies, and release configuration
│  └─ tauri.conf.json                  # Windows, frontend assets, NSIS, and packaging configuration
├─ .gitignore                          # Ignore rules for Node, Rust, IDE, and system files
├─ CHANGELOG.md                        # Chinese and English release changelog
├─ LICENSE                             # GPL-3.0 open-source license
├─ package-lock.json                   # Locked npm dependency versions
├─ package.json                        # npm scripts and frontend dependencies
├─ README.md                           # Chinese project documentation
└─ README_EN.md                        # English project documentation
```

`node_modules/`, `src-tauri/target/`, and `src-tauri/gen/schemas/` contain dependencies, build output, or generated files and are omitted from the source tree.

## Configuration File Location

Program settings and local data are stored for the current Windows user in:

```text
%APPDATA%\wbtool\
```

The main files are:

```text
%APPDATA%\wbtool\settings.json
%APPDATA%\wbtool\schedule.json
```

- `settings.json`: main-interface switches, whiteboard slogan and clock styles, USB ports, and rules.
- `schedule.json`: schedule courses, break periods, and weekday assignments.

If `%APPDATA%\com.wbtool.app\settings.json` exists from an older version, the application attempts to migrate it to the new directory when settings are read.

## License

This project is licensed under the **GNU General Public License v3.0 (GPL-3.0)**. For the full agreement, see the [official GNU license page](https://www.gnu.org/licenses/gpl-3.0.html).
