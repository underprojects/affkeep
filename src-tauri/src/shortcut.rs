//! "Create desktop shortcut" for Linux. The Windows installer and the
//! .deb/.rpm packages make their own shortcuts; an AppImage does not.

#[cfg(target_os = "linux")]
mod imp {
    use std::fs;
    use std::os::unix::fs::PermissionsExt;
    use std::path::PathBuf;

    const ICON: &[u8] = include_bytes!("../icons/128x128.png");

    fn home() -> Option<PathBuf> {
        std::env::var_os("HOME").map(PathBuf::from)
    }

    /// Desktop folder from XDG user-dirs (handles localized names such as "Рабочий стол").
    fn desktop_dir() -> Option<PathBuf> {
        let home = home()?;
        if let Some(d) = std::env::var_os("XDG_DESKTOP_DIR") {
            return Some(PathBuf::from(d));
        }
        let cfg = std::env::var_os("XDG_CONFIG_HOME")
            .map(PathBuf::from)
            .unwrap_or_else(|| home.join(".config"));
        if let Ok(text) = fs::read_to_string(cfg.join("user-dirs.dirs")) {
            for line in text.lines() {
                if let Some(v) = line.trim().strip_prefix("XDG_DESKTOP_DIR=") {
                    let v = v.trim_matches('"').replace("$HOME", &home.display().to_string());
                    return Some(PathBuf::from(v));
                }
            }
        }
        Some(home.join("Desktop"))
    }

    fn quote(s: &str) -> String {
        format!("\"{}\"", s.replace('\\', "\\\\").replace('"', "\\\"").replace('`', "\\`").replace('$', "\\$"))
    }

    pub fn desktop_entry(exec: &str, icon: &str) -> String {
        format!(
            "[Desktop Entry]\nType=Application\nName=AffKeep\nComment=Affiliate links, logins and payout reminders\nExec={} %U\nIcon={}\nTerminal=false\nCategories=Office;Utility;\nStartupWMClass=affkeep\n",
            quote(exec),
            icon
        )
    }

    pub fn create() -> Result<String, String> {
        let exec = std::env::var("APPIMAGE")
            .ok()
            .filter(|s| !s.is_empty())
            .map(Ok)
            .unwrap_or_else(|| std::env::current_exe().map(|p| p.display().to_string()))
            .map_err(|e| e.to_string())?;
        let home = home().ok_or("HOME is not set")?;
        let data = std::env::var_os("XDG_DATA_HOME")
            .map(PathBuf::from)
            .unwrap_or_else(|| home.join(".local/share"));
        let icon_dir = data.join("icons/hicolor/128x128/apps");
        fs::create_dir_all(&icon_dir).map_err(|e| e.to_string())?;
        let icon_path = icon_dir.join("affkeep.png");
        fs::write(&icon_path, ICON).map_err(|e| e.to_string())?;

        let entry = desktop_entry(&exec, &icon_path.display().to_string());
        let apps = data.join("applications");
        fs::create_dir_all(&apps).map_err(|e| e.to_string())?;
        fs::write(apps.join("affkeep.desktop"), &entry).map_err(|e| e.to_string())?;

        let desk = desktop_dir().ok_or("desktop folder not found")?;
        fs::create_dir_all(&desk).map_err(|e| e.to_string())?;
        let file = desk.join("affkeep.desktop");
        fs::write(&file, &entry).map_err(|e| e.to_string())?;
        let _ = fs::set_permissions(&file, fs::Permissions::from_mode(0o755));
        // GNOME shows untrusted launchers as text files until they are marked trusted.
        let _ = std::process::Command::new("gio")
            .args(["set", &file.display().to_string(), "metadata::trusted", "true"])
            .status();
        Ok(file.display().to_string())
    }

    #[cfg(test)]
    mod tests {
        #[test]
        fn entry_quotes_exec() {
            let e = super::desktop_entry("/home/u/My Apps/AffKeep.AppImage", "/x/affkeep.png");
            assert!(e.contains("Exec=\"/home/u/My Apps/AffKeep.AppImage\" %U"));
            assert!(e.starts_with("[Desktop Entry]"));
        }
    }
}

/// Whether this platform offers the in-app "Create desktop shortcut" button.
pub fn available() -> bool {
    cfg!(target_os = "linux")
}

pub fn create() -> Result<String, String> {
    #[cfg(target_os = "linux")]
    {
        imp::create()
    }
    #[cfg(not(target_os = "linux"))]
    {
        Err("not supported on this platform".into())
    }
}
