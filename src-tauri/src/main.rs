// Windows release 构建下隐藏控制台窗口。
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

// 应用可执行入口，实际初始化逻辑位于 wbtool_lib。
fn main() {
    wbtool_lib::run()
}
