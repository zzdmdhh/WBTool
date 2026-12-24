//! U 盘文件浏览和基础文件操作。

use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use serde::Serialize;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UsbFileEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub size: u64,
    pub modified_at: u64,
}

fn drive_root(letter: &str) -> Result<PathBuf, String> {
    let normalized = letter.trim().trim_end_matches('\\').to_uppercase();
    if normalized.len() != 2 || !normalized.ends_with(':') {
        return Err("U盘盘符无效".to_string());
    }

    let root = PathBuf::from(format!("{normalized}\\"));
    if !root.exists() {
        return Err("U盘不存在或已移除".to_string());
    }

    Ok(root)
}

fn ensure_within_root(path: &Path, root: &Path) -> Result<PathBuf, String> {
    let canonical_root = root
        .canonicalize()
        .map_err(|error| format!("无法定位 U 盘根目录：{error}"))?;

    let target = if path.exists() {
        path.canonicalize()
            .map_err(|error| format!("无法访问目标路径：{error}"))?
    } else {
        let parent = path
            .parent()
            .ok_or_else(|| "目标路径无效".to_string())?
            .canonicalize()
            .map_err(|error| format!("目标父目录不存在：{error}"))?;
        let file_name = path.file_name().ok_or_else(|| "目标名称无效".to_string())?;
        parent.join(file_name)
    };

    if !target.starts_with(&canonical_root) {
        return Err("只能操作当前 U 盘内的文件".to_string());
    }

    Ok(target)
}

fn validate_name(name: &str) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty() || trimmed.len() > 255 {
        return Err("名称长度无效".to_string());
    }

    if trimmed.contains(['\\', '/', ':', '*', '?', '"', '<', '>', '|']) {
        return Err("名称包含不能使用的字符".to_string());
    }

    if matches!(trimmed, "." | "..") {
        return Err("名称无效".to_string());
    }

    Ok(trimmed.to_string())
}

fn modified_timestamp(path: &Path) -> u64 {
    path.metadata()
        .and_then(|metadata| metadata.modified())
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}

pub fn list_files(letter: &str, folder: Option<String>) -> Result<Vec<UsbFileEntry>, String> {
    let root = drive_root(letter)?;
    let target = match folder.filter(|value| !value.trim().is_empty()) {
        Some(path) => ensure_within_root(&PathBuf::from(path), &root)?,
        None => root.clone(),
    };

    if !target.is_dir() {
        return Err("目标路径不是文件夹".to_string());
    }

    let mut entries = Vec::new();
    for item in std::fs::read_dir(&target).map_err(|error| format!("无法读取文件夹：{error}"))?
    {
        let item = item.map_err(|error| format!("无法读取文件条目：{error}"))?;
        let path = item.path();
        let metadata = item
            .metadata()
            .map_err(|error| format!("无法读取文件信息：{error}"))?;
        let name = item.file_name().to_string_lossy().into_owned();

        entries.push(UsbFileEntry {
            name,
            path: path.to_string_lossy().into_owned(),
            is_dir: metadata.is_dir(),
            size: if metadata.is_file() {
                metadata.len()
            } else {
                0
            },
            modified_at: modified_timestamp(&path),
        });
    }

    entries.sort_by(|left, right| {
        right
            .is_dir
            .cmp(&left.is_dir)
            .then_with(|| left.name.to_lowercase().cmp(&right.name.to_lowercase()))
    });

    Ok(entries)
}

pub fn rename_file(path: &str, new_name: &str) -> Result<String, String> {
    let source = PathBuf::from(path);
    let root = source
        .ancestors()
        .find(|ancestor| ancestor.parent().is_none())
        .ok_or_else(|| "无法识别 U 盘根目录".to_string())?;
    let source = ensure_within_root(&source, root)?;
    let name = validate_name(new_name)?;
    let destination = source.with_file_name(name);

    if destination.exists() {
        return Err("同名文件或文件夹已存在".to_string());
    }

    std::fs::rename(&source, &destination).map_err(|error| format!("重命名失败：{error}"))?;
    Ok(destination.to_string_lossy().into_owned())
}

pub fn delete_path(path: &str) -> Result<(), String> {
    let target = PathBuf::from(path);
    let root = target
        .ancestors()
        .find(|ancestor| ancestor.parent().is_none())
        .ok_or_else(|| "无法识别 U 盘根目录".to_string())?;
    let target = ensure_within_root(&target, root)?;

    if target == root {
        return Err("不能删除 U 盘根目录".to_string());
    }

    if target.is_dir() {
        std::fs::remove_dir_all(&target).map_err(|error| format!("删除文件夹失败：{error}"))?;
    } else {
        std::fs::remove_file(&target).map_err(|error| format!("删除文件失败：{error}"))?;
    }

    Ok(())
}

pub fn create_folder(parent: &str, folder_name: Option<String>) -> Result<String, String> {
    let parent_path = PathBuf::from(parent);
    let root = parent_path
        .ancestors()
        .find(|ancestor| ancestor.parent().is_none())
        .ok_or_else(|| "无法识别 U 盘根目录".to_string())?;
    let parent_path = ensure_within_root(&parent_path, root)?;

    if !parent_path.is_dir() {
        return Err("新建位置不是文件夹".to_string());
    }

    let base_name = match folder_name {
        Some(name) => validate_name(&name)?,
        None => "新建文件夹".to_string(),
    };

    let mut candidate = parent_path.join(&base_name);
    let mut suffix = 2;
    while candidate.exists() {
        candidate = parent_path.join(format!("{base_name} ({suffix})"));
        suffix += 1;
    }

    std::fs::create_dir(&candidate).map_err(|error| format!("新建文件夹失败：{error}"))?;
    Ok(candidate.to_string_lossy().into_owned())
}

pub fn move_path(source: &str, destination_dir: &str) -> Result<String, String> {
    let source_path = PathBuf::from(source);
    let destination_parent = PathBuf::from(destination_dir);
    let root = source_path
        .ancestors()
        .find(|ancestor| ancestor.parent().is_none())
        .ok_or_else(|| "无法识别 U 盘根目录".to_string())?;

    let source_path = ensure_within_root(&source_path, root)?;
    let destination_parent = ensure_within_root(&destination_parent, root)?;

    if !destination_parent.is_dir() {
        return Err("移动目标不是文件夹".to_string());
    }

    if source_path == destination_parent {
        return Err("文件已在目标文件夹中".to_string());
    }

    if source_path.is_dir() && destination_parent.starts_with(&source_path) {
        return Err("不能把文件夹移动到自身或其子文件夹".to_string());
    }

    let file_name = source_path
        .file_name()
        .ok_or_else(|| "源文件名称无效".to_string())?;
    let destination = destination_parent.join(file_name);

    if destination.exists() {
        return Err("目标文件夹中存在同名项目".to_string());
    }

    std::fs::rename(&source_path, &destination).map_err(|error| format!("移动失败：{error}"))?;
    Ok(destination.to_string_lossy().into_owned())
}
