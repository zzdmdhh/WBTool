//! 可移动磁盘枚举及盘符到 USB 端口的关联。

use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RemovableDrive {
    pub letter: String,
    pub label: String,
    pub port_id: String,
}

#[cfg(windows)]
mod platform {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;

    use super::RemovableDrive;
    use crate::usb_ports;

    const DRIVE_REMOVABLE: u32 = 2;

    unsafe extern "system" {
        fn GetLogicalDrives() -> u32;
        fn GetDriveTypeW(root_path_name: *const u16) -> u32;
        fn GetVolumeInformationW(
            root_path_name: *const u16,
            volume_name_buffer: *mut u16,
            volume_name_size: u32,
            volume_serial_number: *mut u32,
            maximum_component_length: *mut u32,
            file_system_flags: *mut u32,
            file_system_name_buffer: *mut u16,
            file_system_name_size: u32,
        ) -> i32;
    }

    fn to_wide(value: &str) -> Vec<u16> {
        OsStr::new(value)
            .encode_wide()
            .chain(std::iter::once(0))
            .collect()
    }

    fn volume_label(root_path: &[u16]) -> String {
        let mut buffer = [0u16; 261];
        let success = unsafe {
            GetVolumeInformationW(
                root_path.as_ptr(),
                buffer.as_mut_ptr(),
                buffer.len() as u32,
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                0,
            )
        };

        if success == 0 {
            return String::new();
        }

        let length = buffer.iter().position(|value| *value == 0).unwrap_or(0);
        String::from_utf16_lossy(&buffer[..length])
    }

    pub fn list() -> Vec<RemovableDrive> {
        let mut drives = Vec::new();
        let logical_drives = unsafe { GetLogicalDrives() };

        for index in 0..26u32 {
            if logical_drives & (1 << index) == 0 {
                continue;
            }

            let letter = format!("{}:", char::from(b'A' + index as u8));
            let root = format!("{letter}\\");
            let root_wide = to_wide(&root);

            if unsafe { GetDriveTypeW(root_wide.as_ptr()) } != DRIVE_REMOVABLE {
                continue;
            }

            drives.push(RemovableDrive {
                port_id: usb_ports::port_id_for_drive(&letter),
                letter,
                label: volume_label(&root_wide),
            });
        }

        drives
    }
}

#[cfg(windows)]
pub use platform::list;

#[cfg(not(windows))]
pub fn list() -> Vec<RemovableDrive> {
    Vec::new()
}

#[tauri::command]
pub fn list_removable_drives() -> Vec<RemovableDrive> {
    list()
}
