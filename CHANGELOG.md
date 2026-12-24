# 更新日志
# CHANGELOG

## Alpha 0.2.0 - 2026-12-24
### 修复
- 修复部分已知 bug

### 新增
- 白板模块新增撤销重做、PDF 导出、.wbwb 工程导入导出，提升页数上限与图片导出清晰度；新增标语、时间样式自定义设置
- 新增课程表原型模块
- 重构主界面布局，替换原有临时主界面，支持桌面图标展示、智慧信息、U盘文件智能读取功能
- 设置新增 “恢复默认设置” 功能
- 课程表模块原型（此模块暂时只是原型，不保证所有功能的可用性）

### 调整
- 调整部分界面文字、图标、按钮等的展示，优化操作逻辑与视觉表现
- 代码整理优化，提升运行效率

### 预留

### 备注
- Alpha 0.1.2 Snapshot 为临时迭代提交，该快照变更合并至本版本
- 程序配置文件存放路径：`%APPDATA%\wbtool\`
- 此次 0.2.0 版本更新巨大，部分内容不保证其可用性和稳定性，我们正在持续努力的开发

## Alpha 0.2.0 - 2026-12-24

### Fixed
- Fixed several known bugs.

### Added
- Added stroke-level undo and redo, PDF export, and `.wbwb` project import/export to the whiteboard; raised the page limit, improved image export clarity, and added customizable slogan and clock styles.
- Added the initial schedule module prototype.
- Rebuilt the main interface layout to replace the previous temporary version, adding desktop icon display, smart information, and intelligent USB drive file reading.
- Added default-reset actions to Settings.
- Added the schedule module prototype. This module is currently only a prototype, and availability of all features is not guaranteed.

### Changed
- Adjusted the presentation of selected interface text, icons, buttons, and related elements to improve interaction logic and visual consistency.
- Organized and optimized the codebase to improve runtime efficiency.

### Reserved

### Notes
- Alpha 0.1.2 Snapshot was a temporary iterative commit, and its changes are merged into this release.
- Configuration files are stored in `%APPDATA%\wbtool\`.
- The 0.2.0 update contains major changes. Availability and stability of some features are not guaranteed, and development is continuing.

## Alpha 0.1.1 - 2026-12-23

### 修复
- 修复部分场景下白板模块与主界面抢置顶的问题，调整打开白板模块相关逻辑

### 新增
- 新增白板导出二级菜单，支持导出为 PNG、JPG 文件

### 调整
- 调整画笔、橡皮擦按钮点击交互逻辑和默认粗细
- 调整部分界面文字、图标、按钮等的展示，优化操作逻辑与视觉表现
- 代码整理优化，提升运行效率

### 预留
- 预留课程表模块入口
- 预留课程表模块设置项
- 预留 .pdf 文件导出入口
- 预留 .wbwb 工程文件导出入口
- 预留检查更新按钮

### 备注
- 程序设置配置文件存放路径：`%APPDATA%\wbtool\settings.json`

## Alpha 0.1.1 - 2026-12-23

### Fixed
- Fixed an issue where the whiteboard module and the main window could compete for top focus in some scenarios, and adjusted the whiteboard opening logic.

### Added
- Added a secondary whiteboard export menu supporting PNG and JPG export.

### Changed
- Adjusted the click interaction and default width of the pen and eraser buttons.
- Updated selected interface text, icons, and buttons to improve interaction and visual presentation.
- Refactored and optimized the code structure for better operating efficiency.

### Reserved
- Reserved the schedule module entry.
- Reserved schedule module settings.
- Reserved the `.pdf` export entry.
- Reserved the `.wbwb` project file export entry.
- Reserved the check-for-updates button.

### Notes
- Application settings are stored at `%APPDATA%\wbtool\settings.json`.

## Alpha 0.1.0 - 2026-12-22

### 新增
- 新增程序主界面（临时版），实现各模块打开、程序退出功能
- 新增白板模块：基础绘制、时间显示、标语显示、多页管理、图片导出
- 新增设置与关于模块：支持部分内容自定义设置、查看项目介绍

### 预留
- 预留课程表模块入口
- 预留课程表模块设置项
- 预留 PDF 导出入口
- 预留 .wbwb 工程文件导出入口

### 备注
- 程序设置配置文件存放路径：`%APPDATA%\wbtool\settings.json`

## Alpha 0.1.0 - 2026-12-22

### Added
- Added a temporary main application window for opening modules and exiting the program.
- Added the whiteboard module with basic drawing, time display, slogan display, page management, and image export.
- Added the Settings & About module with partial customization and project information.

### Reserved
- Reserved the schedule module entry.
- Reserved schedule settings.
- Reserved the PDF export entry.
- Reserved the `.wbwb` project file export entry.

### Notes
- Application settings are stored at `%APPDATA%\wbtool\settings.json`.