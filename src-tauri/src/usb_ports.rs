//! U 盘盘符到 USB 物理端口拓扑的最佳努力映射。

use windows_sys::Win32::Devices::DeviceAndDriverInstallation::{
    CM_DRP_ADDRESS, CM_DRP_LOCATION_INFORMATION, CM_DRP_LOCATION_PATHS,
    CM_Get_DevNode_Registry_PropertyW, CM_Get_Device_IDW, CM_Get_Parent, DIGCF_DEVICEINTERFACE,
    DIGCF_PRESENT, HDEVINFO, SP_DEVICE_INTERFACE_DATA, SP_DEVINFO_DATA,
    SetupDiDestroyDeviceInfoList, SetupDiEnumDeviceInterfaces, SetupDiGetClassDevsW,
    SetupDiGetDeviceInterfaceDetailW,
};
use windows_sys::Win32::Foundation::{CloseHandle, INVALID_HANDLE_VALUE};
use windows_sys::Win32::Storage::FileSystem::{
    CreateFileW, FILE_SHARE_READ, FILE_SHARE_WRITE, IOCTL_VOLUME_GET_VOLUME_DISK_EXTENTS,
    OPEN_EXISTING,
};
use windows_sys::Win32::System::IO::DeviceIoControl;
use windows_sys::Win32::System::Ioctl::{
    GUID_DEVINTERFACE_DISK, IOCTL_STORAGE_GET_DEVICE_NUMBER, STORAGE_DEVICE_NUMBER,
    VOLUME_DISK_EXTENTS,
};
use windows_sys::core::GUID;

const GENERIC_READ: u32 = 0x8000_0000;
const CM_SUCCESS: u32 = 0;
const INVALID_DEVICE_INFO: isize = -1;

#[repr(C)]
struct DetailBuffer {
    cb_size: u32,
    path: [u16; 1],
}

fn to_wide(value: &str) -> Vec<u16> {
    value.encode_utf16().chain(std::iter::once(0)).collect()
}

fn read_wide_buffer(buffer: &[u16]) -> String {
    let length = buffer
        .iter()
        .position(|value| *value == 0)
        .unwrap_or(buffer.len());
    String::from_utf16_lossy(&buffer[..length])
}

fn device_id(node: u32) -> String {
    let mut buffer = [0u16; 2048];
    let result = unsafe { CM_Get_Device_IDW(node, buffer.as_mut_ptr(), buffer.len() as u32, 0) };

    if result == CM_SUCCESS {
        read_wide_buffer(&buffer)
    } else {
        String::new()
    }
}

fn string_property(node: u32, property: u32) -> String {
    let mut buffer = [0u16; 1024];
    let mut length = (buffer.len() * 2) as u32;
    let mut data_type = 0u32;

    let result = unsafe {
        CM_Get_DevNode_Registry_PropertyW(
            node,
            property,
            &mut data_type,
            buffer.as_mut_ptr() as *mut core::ffi::c_void,
            &mut length,
            0,
        )
    };

    if result == CM_SUCCESS {
        read_wide_buffer(&buffer)
    } else {
        String::new()
    }
}

fn dword_property(node: u32, property: u32) -> Option<u32> {
    let mut value = 0u32;
    let mut length = std::mem::size_of::<u32>() as u32;
    let mut data_type = 0u32;

    let result = unsafe {
        CM_Get_DevNode_Registry_PropertyW(
            node,
            property,
            &mut data_type,
            &mut value as *mut u32 as *mut core::ffi::c_void,
            &mut length,
            0,
        )
    };

    (result == CM_SUCCESS && length >= std::mem::size_of::<u32>() as u32).then_some(value)
}

fn parent_node(node: u32) -> Option<u32> {
    let mut parent = 0u32;
    let result = unsafe { CM_Get_Parent(&mut parent, node, 0) };
    (result == CM_SUCCESS && parent != 0 && parent != node).then_some(parent)
}

fn port_topology(disk_node: u32) -> String {
    let mut node = disk_node;
    let mut fallback = String::new();

    for _ in 0..14 {
        let current_id = device_id(node);
        let location = string_property(node, CM_DRP_LOCATION_INFORMATION);
        let location_paths = string_property(node, CM_DRP_LOCATION_PATHS);
        let address = dword_property(node, CM_DRP_ADDRESS).unwrap_or(0);

        if location.contains("Port_") {
            return location;
        }

        if fallback.is_empty()
            && (location_paths.contains("USB") || location_paths.contains("PCIROOT"))
        {
            fallback = location_paths;
        }

        if fallback.is_empty()
            && address > 0
            && current_id.starts_with("USB\\")
            && !current_id.starts_with("USB\\ROOT_HUB")
            && let Some(parent) = parent_node(node)
        {
            let parent_id = device_id(parent);
            if !parent_id.is_empty() {
                return format!("{parent_id}|Port_{address}");
            }
        }

        let Some(parent) = parent_node(node) else {
            break;
        };
        node = parent;
    }

    fallback
}

fn storage_device_number(handle: windows_sys::Win32::Foundation::HANDLE) -> Option<u32> {
    let mut number = unsafe { std::mem::zeroed::<STORAGE_DEVICE_NUMBER>() };
    let mut returned = 0u32;
    let success = unsafe {
        DeviceIoControl(
            handle,
            IOCTL_STORAGE_GET_DEVICE_NUMBER,
            std::ptr::null(),
            0,
            &mut number as *mut _ as *mut core::ffi::c_void,
            std::mem::size_of::<STORAGE_DEVICE_NUMBER>() as u32,
            &mut returned,
            std::ptr::null_mut(),
        )
    };

    (success != 0).then_some(number.DeviceNumber)
}

fn disk_number_for_path(path: &str) -> Option<u32> {
    let wide_path = to_wide(path);

    unsafe {
        let handle = CreateFileW(
            wide_path.as_ptr(),
            GENERIC_READ,
            FILE_SHARE_READ | FILE_SHARE_WRITE,
            std::ptr::null(),
            OPEN_EXISTING,
            0,
            std::ptr::null_mut(),
        );

        if handle == INVALID_HANDLE_VALUE {
            return None;
        }

        let number = storage_device_number(handle);
        let _ = CloseHandle(handle);
        number
    }
}

fn disk_number_for_volume(letter: &str) -> Option<u32> {
    let volume_path = format!("\\\\.\\{letter}");
    let wide_path = to_wide(&volume_path);

    unsafe {
        let handle = CreateFileW(
            wide_path.as_ptr(),
            GENERIC_READ,
            FILE_SHARE_READ | FILE_SHARE_WRITE,
            std::ptr::null(),
            OPEN_EXISTING,
            0,
            std::ptr::null_mut(),
        );

        if handle != INVALID_HANDLE_VALUE {
            let mut extents = std::mem::zeroed::<VOLUME_DISK_EXTENTS>();
            let mut returned = 0u32;
            let extent_result = DeviceIoControl(
                handle,
                IOCTL_VOLUME_GET_VOLUME_DISK_EXTENTS,
                std::ptr::null(),
                0,
                &mut extents as *mut _ as *mut core::ffi::c_void,
                std::mem::size_of::<VOLUME_DISK_EXTENTS>() as u32,
                &mut returned,
                std::ptr::null_mut(),
            );

            if extent_result != 0 && extents.NumberOfDiskExtents > 0 {
                let _ = CloseHandle(handle);
                return Some(extents.Extents[0].DiskNumber);
            }

            let number = storage_device_number(handle);
            let _ = CloseHandle(handle);
            if number.is_some() {
                return number;
            }
        }
    }

    disk_number_for_path(&volume_path)
}

fn device_path_from_detail(buffer: &[u8]) -> Option<String> {
    let detail = unsafe { &*(buffer.as_ptr() as *const DetailBuffer) };
    if detail.cb_size == 0 {
        return None;
    }

    Some(read_wide_buffer(&detail.path))
}

fn disk_node_for_number(target_number: u32) -> Option<u32> {
    unsafe {
        let class_devices: HDEVINFO = SetupDiGetClassDevsW(
            &GUID_DEVINTERFACE_DISK as *const GUID,
            std::ptr::null(),
            std::ptr::null_mut(),
            DIGCF_PRESENT | DIGCF_DEVICEINTERFACE,
        );

        if class_devices == INVALID_DEVICE_INFO {
            return None;
        }

        let mut interface_data = SP_DEVICE_INTERFACE_DATA {
            cbSize: std::mem::size_of::<SP_DEVICE_INTERFACE_DATA>() as u32,
            ..Default::default()
        };
        let mut index = 0u32;
        let mut result_node = None;

        loop {
            let enum_result = SetupDiEnumDeviceInterfaces(
                class_devices,
                std::ptr::null(),
                &GUID_DEVINTERFACE_DISK as *const GUID,
                index,
                &mut interface_data,
            );

            if enum_result == 0 {
                break;
            }

            let mut required_size = 0u32;
            let mut device_info = SP_DEVINFO_DATA {
                cbSize: std::mem::size_of::<SP_DEVINFO_DATA>() as u32,
                ..Default::default()
            };

            SetupDiGetDeviceInterfaceDetailW(
                class_devices,
                &interface_data,
                std::ptr::null_mut(),
                0,
                &mut required_size,
                &mut device_info,
            );

            if required_size > 0 {
                let mut buffer = vec![0u8; required_size as usize];
                let detail = buffer.as_mut_ptr()
                    as *mut windows_sys::Win32::Devices::DeviceAndDriverInstallation::SP_DEVICE_INTERFACE_DETAIL_DATA_W;
                (*detail).cbSize = if cfg!(target_arch = "x86") { 6 } else { 8 };

                let detail_result = SetupDiGetDeviceInterfaceDetailW(
                    class_devices,
                    &interface_data,
                    detail,
                    required_size,
                    std::ptr::null_mut(),
                    &mut device_info,
                );

                if detail_result != 0
                    && let Some(path) = device_path_from_detail(&buffer)
                    && disk_number_for_path(&path) == Some(target_number)
                {
                    result_node = Some(device_info.DevInst);
                    break;
                }
            }

            index += 1;
        }

        let _ = SetupDiDestroyDeviceInfoList(class_devices);
        result_node
    }
}

pub fn port_id_for_drive(letter: &str) -> String {
    let Some(disk_number) = disk_number_for_volume(letter) else {
        return "unknown".to_string();
    };

    let Some(disk_node) = disk_node_for_number(disk_number) else {
        return format!("disk-{disk_number}");
    };

    let topology = port_topology(disk_node);
    if topology.is_empty() {
        format!("disk-{disk_number}")
    } else {
        topology
    }
}
