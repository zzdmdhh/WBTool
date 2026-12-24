//! Windows 桌面图标枚举、系统图标提取和外部程序启动。

use std::ffi::c_void;
use std::path::PathBuf;

use serde::Serialize;
use windows_sys::Win32::Foundation::{HWND, MAX_PATH};
use windows_sys::Win32::Graphics::Gdi::{
    BI_RGB, BITMAP, BITMAPINFO, DIB_RGB_COLORS, DeleteObject, GetDC, GetDIBits, GetObjectW,
    ReleaseDC,
};
use windows_sys::Win32::System::Registry::{
    HKEY_CURRENT_USER, KEY_READ, REG_DWORD, RegCloseKey, RegOpenKeyExW, RegQueryValueExW,
};
use windows_sys::Win32::UI::Shell::{
    FOLDERID_Desktop, FOLDERID_PublicDesktop, SHCONTF_FOLDERS, SHCONTF_INCLUDEHIDDEN,
    SHCONTF_NONFOLDERS, SHELLEXECUTEINFOW, SHGFI_ICON, SHGFI_LARGEICON, SHGFI_PIDL,
    SHGetDesktopFolder, SHGetFileInfoW, SHGetKnownFolderPath, SHParseDisplayName, ShellExecuteExW,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    DestroyIcon, GetIconInfo, HICON, ICONINFO, SW_MAXIMIZE,
};
use windows_sys::core::{GUID, HRESULT};

const SHGDN_NORMAL: u32 = 0;
const SHGDN_FORPARSING: u32 = 0x8000;
const STRRET_WSTR: u32 = 0;
const STRRET_OFFSET: u32 = 1;
const STRRET_CSTR: u32 = 2;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopItem {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub target: String,
    pub icon: String,
}

#[repr(C)]
struct ShellFolder {
    vtable: *const ShellFolderVtbl,
}

#[repr(C)]
struct ShellFolderVtbl {
    _query_interface: usize,
    _add_ref: usize,
    release: unsafe extern "system" fn(*mut c_void) -> u32,
    parse_display_name: usize,
    enum_objects:
        unsafe extern "system" fn(*mut c_void, HWND, u32, *mut *mut EnumIdList) -> HRESULT,
    _bind_to_object: usize,
    _bind_to_storage: usize,
    _compare_ids: usize,
    _create_view_object: usize,
    _get_attributes_of: usize,
    _get_ui_object_of: usize,
    get_display_name_of:
        unsafe extern "system" fn(*mut c_void, *const u8, u32, *mut StrRet) -> HRESULT,
}

#[repr(C)]
struct EnumIdList {
    vtable: *const EnumIdListVtbl,
}

#[repr(C)]
struct EnumIdListVtbl {
    _query_interface: usize,
    _add_ref: usize,
    release: unsafe extern "system" fn(*mut c_void) -> u32,
    next: unsafe extern "system" fn(*mut c_void, u32, *mut *mut u8, *mut u32) -> HRESULT,
}

#[repr(C)]
struct StrRet {
    u_type: u32,
    _padding: u32,
    data: StrRetData,
}

#[repr(C)]
union StrRetData {
    ole_string: *mut u16,
    offset: u32,
    c_string: [u8; MAX_PATH as usize],
}

#[link(name = "ole32")]
unsafe extern "system" {
    fn CoInitializeEx(pv_reserved: *mut c_void, dw_co_init: u32) -> HRESULT;
    fn CoTaskMemFree(pv: *mut c_void);
}

fn to_wide(value: &str) -> Vec<u16> {
    value.encode_utf16().chain(std::iter::once(0)).collect()
}

fn wide_ptr_to_string(ptr: *const u16) -> String {
    if ptr.is_null() {
        return String::new();
    }

    let mut length = 0;
    unsafe {
        while *ptr.add(length) != 0 {
            length += 1;
        }
        String::from_utf16_lossy(std::slice::from_raw_parts(ptr, length))
    }
}

fn known_folder(id: &GUID) -> Option<PathBuf> {
    unsafe {
        let mut path_ptr: *mut u16 = std::ptr::null_mut();
        let result = SHGetKnownFolderPath(id, 0, std::ptr::null_mut(), &mut path_ptr);
        if result != 0 || path_ptr.is_null() {
            return None;
        }

        let path = wide_ptr_to_string(path_ptr);
        CoTaskMemFree(path_ptr as *mut c_void);
        if path.is_empty() {
            None
        } else {
            Some(PathBuf::from(path))
        }
    }
}

fn strret_to_string(strret: &StrRet, pidl: *const u8) -> String {
    unsafe {
        match strret.u_type {
            STRRET_WSTR => {
                let value = strret.data.ole_string;
                let result = wide_ptr_to_string(value);
                if !value.is_null() {
                    CoTaskMemFree(value as *mut c_void);
                }
                result
            }
            STRRET_CSTR => {
                let bytes = &strret.data.c_string;
                let length = bytes
                    .iter()
                    .position(|byte| *byte == 0)
                    .unwrap_or(bytes.len());
                String::from_utf8_lossy(&bytes[..length]).into_owned()
            }
            STRRET_OFFSET => {
                if pidl.is_null() {
                    return String::new();
                }
                let offset = strret.data.offset as isize;
                let text_ptr = pidl.offset(offset) as *const i8;
                std::ffi::CStr::from_ptr(text_ptr)
                    .to_string_lossy()
                    .into_owned()
            }
            _ => String::new(),
        }
    }
}

fn display_name(folder: *mut ShellFolder, pidl: *const u8, flags: u32) -> String {
    unsafe {
        let vtable = &*(*folder).vtable;
        let mut strret = std::mem::zeroed::<StrRet>();
        let result = (vtable.get_display_name_of)(folder as *mut c_void, pidl, flags, &mut strret);

        if result != 0 {
            return String::new();
        }

        strret_to_string(&strret, pidl)
    }
}

fn extract_guid(value: &str) -> Option<String> {
    let start = value.find('{')?;
    let end = value[start..].find('}')? + start + 1;
    Some(value[start..end].to_string())
}

const RECYCLE_BIN_CLSID: &str = "{645FF040-5081-101B-9F08-00AA002F954E}";

fn desktop_icon_hide_value(clsid: &str) -> Option<u32> {
    const SUB_KEYS: [&str; 2] = [
        "Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\HideDesktopIcons\\NewStartPanel",
        "Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\HideDesktopIcons\\ClassicStartMenu",
    ];

    for sub_key in SUB_KEYS {
        let sub_key_wide = to_wide(sub_key);
        let value_name = to_wide(clsid);
        let mut key = std::ptr::null_mut();

        let open_result = unsafe {
            RegOpenKeyExW(
                HKEY_CURRENT_USER,
                sub_key_wide.as_ptr(),
                0,
                KEY_READ,
                &mut key,
            )
        };

        if open_result != 0 || key.is_null() {
            continue;
        }

        let mut data_type = 0u32;
        let mut data = 0u32;
        let mut data_size = std::mem::size_of::<u32>() as u32;
        let query_result = unsafe {
            RegQueryValueExW(
                key,
                value_name.as_ptr(),
                std::ptr::null_mut(),
                &mut data_type,
                &mut data as *mut u32 as *mut u8,
                &mut data_size,
            )
        };

        unsafe {
            let _ = RegCloseKey(key);
        }

        if query_result == 0 && data_type == REG_DWORD {
            return Some(data);
        }
    }

    None
}

fn user_namespace_icon_exists(clsid: &str) -> bool {
    let sub_key = format!(
        "Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Desktop\\NameSpace\\{clsid}"
    );
    let sub_key_wide = to_wide(&sub_key);
    let mut key = std::ptr::null_mut();

    let result = unsafe {
        RegOpenKeyExW(
            HKEY_CURRENT_USER,
            sub_key_wide.as_ptr(),
            0,
            KEY_READ,
            &mut key,
        )
    };

    if result == 0 && !key.is_null() {
        unsafe {
            let _ = RegCloseKey(key);
        }
        true
    } else {
        false
    }
}

fn is_virtual_desktop_icon_visible(clsid: &str) -> bool {
    match desktop_icon_hide_value(clsid) {
        Some(1) => false,
        Some(0) => true,
        _ => clsid.eq_ignore_ascii_case(RECYCLE_BIN_CLSID) || user_namespace_icon_exists(clsid),
    }
}

fn base64_encode(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut output = String::with_capacity(bytes.len().div_ceil(3) * 4);

    for chunk in bytes.chunks(3) {
        let first = chunk[0] as u32;
        let second = chunk.get(1).copied().unwrap_or(0) as u32;
        let third = chunk.get(2).copied().unwrap_or(0) as u32;
        let triple = (first << 16) | (second << 8) | third;

        output.push(TABLE[((triple >> 18) & 63) as usize] as char);
        output.push(TABLE[((triple >> 12) & 63) as usize] as char);
        output.push(if chunk.len() > 1 {
            TABLE[((triple >> 6) & 63) as usize] as char
        } else {
            '='
        });
        output.push(if chunk.len() > 2 {
            TABLE[(triple & 63) as usize] as char
        } else {
            '='
        });
    }

    output
}

fn icon_to_data_url(icon: HICON) -> Option<String> {
    if icon.is_null() {
        return None;
    }

    unsafe {
        let mut icon_info: ICONINFO = std::mem::zeroed();
        if GetIconInfo(icon, &mut icon_info) == 0 || icon_info.hbmColor.is_null() {
            if !icon_info.hbmMask.is_null() {
                DeleteObject(icon_info.hbmMask);
            }
            DestroyIcon(icon);
            return None;
        }

        let mut bitmap = std::mem::zeroed::<BITMAP>();
        GetObjectW(
            icon_info.hbmColor,
            std::mem::size_of::<BITMAP>() as i32,
            &mut bitmap as *mut BITMAP as *mut c_void,
        );

        let width = bitmap.bmWidth;
        let height = bitmap.bmHeight;
        if width <= 0 || height <= 0 || width > 256 || height > 256 {
            DeleteObject(icon_info.hbmColor);
            if !icon_info.hbmMask.is_null() {
                DeleteObject(icon_info.hbmMask);
            }
            DestroyIcon(icon);
            return None;
        }

        let screen_dc = GetDC(std::ptr::null_mut());
        let mut bitmap_info: BITMAPINFO = std::mem::zeroed();
        bitmap_info.bmiHeader.biSize =
            std::mem::size_of::<windows_sys::Win32::Graphics::Gdi::BITMAPINFOHEADER>() as u32;
        bitmap_info.bmiHeader.biWidth = width;
        bitmap_info.bmiHeader.biHeight = height;
        bitmap_info.bmiHeader.biPlanes = 1;
        bitmap_info.bmiHeader.biBitCount = 32;
        bitmap_info.bmiHeader.biCompression = BI_RGB;

        let pixel_count = (width * height) as usize;
        let mut color_bytes = vec![0u8; pixel_count * 4];
        let copied_rows = GetDIBits(
            screen_dc,
            icon_info.hbmColor,
            0,
            height as u32,
            color_bytes.as_mut_ptr() as *mut c_void,
            &mut bitmap_info,
            DIB_RGB_COLORS,
        );
        ReleaseDC(std::ptr::null_mut(), screen_dc);

        DeleteObject(icon_info.hbmColor);
        if !icon_info.hbmMask.is_null() {
            DeleteObject(icon_info.hbmMask);
        }
        DestroyIcon(icon);

        if copied_rows == 0 {
            return None;
        }

        let has_alpha = color_bytes
            .as_chunks::<4>()
            .0
            .iter()
            .any(|pixel| pixel[3] != 0);
        if !has_alpha {
            for index in (3..color_bytes.len()).step_by(4) {
                color_bytes[index] = 255;
            }
        }

        let mask_row_bytes = ((width + 31) / 32 * 4) as usize;
        let mut mask_bytes = vec![0u8; mask_row_bytes * height as usize];
        for y in 0..height {
            for x in 0..width {
                let alpha_index = ((y * width + x) * 4 + 3) as usize;
                if color_bytes[alpha_index] == 0 {
                    mask_bytes[y as usize * mask_row_bytes + x as usize / 8] |= 0x80 >> (x % 8);
                }
            }
        }

        let mut ico = Vec::with_capacity(22 + 40 + color_bytes.len() + mask_bytes.len());
        ico.extend_from_slice(&0u16.to_le_bytes());
        ico.extend_from_slice(&1u16.to_le_bytes());
        ico.extend_from_slice(&1u16.to_le_bytes());

        ico.push(if width >= 256 { 0 } else { width as u8 });
        ico.push(if height >= 256 { 0 } else { height as u8 });
        ico.push(0);
        ico.push(0);
        ico.extend_from_slice(&1u16.to_le_bytes());
        ico.extend_from_slice(&32u16.to_le_bytes());
        let image_size = (40 + color_bytes.len() + mask_bytes.len()) as u32;
        ico.extend_from_slice(&image_size.to_le_bytes());
        ico.extend_from_slice(&22u32.to_le_bytes());

        ico.extend_from_slice(&40u32.to_le_bytes());
        ico.extend_from_slice(&width.to_le_bytes());
        ico.extend_from_slice(&(height * 2).to_le_bytes());
        ico.extend_from_slice(&1u16.to_le_bytes());
        ico.extend_from_slice(&32u16.to_le_bytes());
        ico.extend_from_slice(&0u32.to_le_bytes());
        let pixel_data_size = (color_bytes.len() + mask_bytes.len()) as u32;
        ico.extend_from_slice(&pixel_data_size.to_le_bytes());
        ico.extend_from_slice(&0u32.to_le_bytes());
        ico.extend_from_slice(&0u32.to_le_bytes());
        ico.extend_from_slice(&0u32.to_le_bytes());
        ico.extend_from_slice(&0u32.to_le_bytes());
        ico.extend_from_slice(&color_bytes);
        ico.extend_from_slice(&mask_bytes);

        Some(format!("data:image/x-icon;base64,{}", base64_encode(&ico)))
    }
}

fn shell_icon_for_path(path: &str) -> String {
    let wide_path = to_wide(path);
    let mut file_info = unsafe { std::mem::zeroed::<windows_sys::Win32::UI::Shell::SHFILEINFOW>() };
    let result = unsafe {
        SHGetFileInfoW(
            wide_path.as_ptr(),
            0,
            &mut file_info,
            std::mem::size_of_val(&file_info) as u32,
            SHGFI_ICON | SHGFI_LARGEICON,
        )
    };

    if result == 0 || file_info.hIcon.is_null() {
        return String::new();
    }

    icon_to_data_url(file_info.hIcon).unwrap_or_default()
}

fn shell_icon_for_parsing(parsing_name: &str) -> String {
    let wide_name = to_wide(parsing_name);
    let mut pidl: *mut windows_sys::Win32::UI::Shell::Common::ITEMIDLIST = std::ptr::null_mut();
    let parse_result = unsafe {
        SHParseDisplayName(
            wide_name.as_ptr(),
            std::ptr::null_mut(),
            &mut pidl,
            0,
            std::ptr::null_mut(),
        )
    };

    if parse_result != 0 || pidl.is_null() {
        return String::new();
    }

    let mut file_info = unsafe { std::mem::zeroed::<windows_sys::Win32::UI::Shell::SHFILEINFOW>() };
    let result = unsafe {
        SHGetFileInfoW(
            pidl as *const u16,
            0,
            &mut file_info,
            std::mem::size_of_val(&file_info) as u32,
            SHGFI_ICON | SHGFI_LARGEICON | SHGFI_PIDL,
        )
    };

    unsafe {
        CoTaskMemFree(pidl as *mut c_void);
    }

    if result == 0 || file_info.hIcon.is_null() {
        return String::new();
    }

    icon_to_data_url(file_info.hIcon).unwrap_or_default()
}

fn virtual_shell_items() -> Vec<DesktopItem> {
    let mut items = Vec::new();

    unsafe {
        let _ = CoInitializeEx(std::ptr::null_mut(), 2);

        let mut desktop_ptr: *mut c_void = std::ptr::null_mut();
        if SHGetDesktopFolder(&mut desktop_ptr) != 0 || desktop_ptr.is_null() {
            return items;
        }

        let desktop = desktop_ptr as *mut ShellFolder;
        let vtable = &*(*desktop).vtable;
        let mut enum_ptr: *mut EnumIdList = std::ptr::null_mut();
        let flags = SHCONTF_FOLDERS | SHCONTF_NONFOLDERS | SHCONTF_INCLUDEHIDDEN;

        let enum_result = (vtable.enum_objects)(
            desktop as *mut c_void,
            HWND::default(),
            flags as u32,
            &mut enum_ptr,
        );

        if enum_result == 0 && !enum_ptr.is_null() {
            let enum_vtable = &*(*enum_ptr).vtable;

            loop {
                let mut pidl: *mut u8 = std::ptr::null_mut();
                let mut fetched = 0u32;
                let next_result =
                    (enum_vtable.next)(enum_ptr as *mut c_void, 1, &mut pidl, &mut fetched);

                if next_result != 0 || fetched == 0 || pidl.is_null() {
                    break;
                }

                let name = display_name(desktop, pidl, SHGDN_NORMAL);
                let parsing = display_name(desktop, pidl, SHGDN_FORPARSING);

                if parsing.starts_with("::") && !name.is_empty() {
                    let visible = extract_guid(&parsing)
                        .map(|clsid| is_virtual_desktop_icon_visible(&clsid))
                        .unwrap_or(false);

                    if visible {
                        let icon = shell_icon_for_parsing(&parsing);
                        items.push(DesktopItem {
                            id: format!("shell:{parsing}"),
                            name,
                            kind: "virtual".to_string(),
                            target: parsing,
                            icon,
                        });
                    }
                }

                CoTaskMemFree(pidl as *mut c_void);
            }

            (enum_vtable.release)(enum_ptr as *mut c_void);
        }

        (vtable.release)(desktop as *mut c_void);
    }

    items
}

fn physical_desktop_items() -> Vec<DesktopItem> {
    let mut directories = Vec::new();

    if let Some(user_desktop) = known_folder(&FOLDERID_Desktop) {
        directories.push(user_desktop);
    }
    if let Some(public_desktop) = known_folder(&FOLDERID_PublicDesktop) {
        directories.push(public_desktop);
    }

    let mut items = Vec::new();

    for directory in directories {
        let Ok(entries) = std::fs::read_dir(&directory) else {
            continue;
        };

        for entry in entries.flatten() {
            let path = entry.path();
            let Some(file_name) = path.file_name().and_then(|value| value.to_str()) else {
                continue;
            };

            if file_name.eq_ignore_ascii_case("desktop.ini") {
                continue;
            }

            let is_shortcut = path
                .extension()
                .and_then(|value| value.to_str())
                .is_some_and(|ext| ext.eq_ignore_ascii_case("lnk"));
            let is_dir = path.is_dir();

            let kind = if is_shortcut {
                "shortcut"
            } else if is_dir {
                "folder"
            } else {
                "file"
            };

            let display_name = if is_shortcut {
                path.file_stem()
                    .and_then(|value| value.to_str())
                    .unwrap_or(file_name)
                    .to_string()
            } else {
                file_name.to_string()
            };

            let target = path.to_string_lossy().into_owned();
            let icon = shell_icon_for_path(&target);
            items.push(DesktopItem {
                id: format!("file:{}", target.to_lowercase()),
                name: display_name,
                kind: kind.to_string(),
                target,
                icon,
            });
        }
    }

    items
}

pub fn list_items() -> Vec<DesktopItem> {
    let mut items = virtual_shell_items();
    items.extend(physical_desktop_items());

    let mut unique_by_id = std::collections::HashSet::new();
    items.retain(|item| unique_by_id.insert(item.id.clone()));

    let mut unique_by_name = std::collections::HashMap::<String, DesktopItem>::new();
    for item in items {
        let key = item.name.to_lowercase();
        let replace = match unique_by_name.get(&key) {
            Some(existing) => existing.kind == "virtual" && item.kind != "virtual",
            None => true,
        };

        if replace {
            unique_by_name.insert(key, item);
        }
    }

    let mut result: Vec<DesktopItem> = unique_by_name.into_values().collect();
    result.sort_by_key(|item| item.name.to_lowercase());
    result
}

pub struct LaunchedProgram {
    pub process_handle: isize,
}

fn shell_execute_maximized(target: &str) -> Result<LaunchedProgram, String> {
    let wide_target = to_wide(target);
    let verb = to_wide("open");
    let mut execute_info: SHELLEXECUTEINFOW = unsafe { std::mem::zeroed() };
    execute_info.cbSize = std::mem::size_of::<SHELLEXECUTEINFOW>() as u32;
    execute_info.fMask = windows_sys::Win32::UI::Shell::SEE_MASK_NOCLOSEPROCESS;
    execute_info.lpVerb = verb.as_ptr();
    execute_info.lpFile = wide_target.as_ptr();
    execute_info.nShow = SW_MAXIMIZE;

    let success = unsafe { ShellExecuteExW(&mut execute_info) };
    if success == 0 {
        return Err("系统无法打开该项目".to_string());
    }

    Ok(LaunchedProgram {
        process_handle: execute_info.hProcess as isize,
    })
}

pub fn open_item(kind: &str, target: &str) -> Result<LaunchedProgram, String> {
    match kind {
        "virtual" | "shortcut" => shell_execute_maximized(target),
        _ => Err("暂时不支持打开文件夹与文件".to_string()),
    }
}

pub fn open_path(target: &str) -> Result<LaunchedProgram, String> {
    shell_execute_maximized(target)
}
