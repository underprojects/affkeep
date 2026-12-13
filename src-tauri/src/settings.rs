//! Non-secret app settings, stored as plain JSON next to the vault.

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;

pub const SETTINGS_FILE: &str = "settings.json";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum UpdateMode {
    /// Check on launch, download in the background, show "What's new".
    Auto,
    /// Only check when the user presses "Check for updates".
    Manual,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Settings {
    /// UI language code ("en", "ru", "es"); None = English.
    pub language: Option<String>,
    /// "dark" (default), "light" or "system".
    pub theme: String,
    /// Show the "Recommended tools" partner block.
    pub show_recommended: bool,
    /// When true the app makes no network requests at all
    /// (no update checks, no refresh of the recommended links).
    pub offline_mode: bool,
    pub update_mode: UpdateMode,
    pub auto_lock_minutes: u32,
    pub clipboard_clear_seconds: u32,
    pub notifications: bool,
    /// Local hour after which the daily reminder may be shown.
    pub notify_hour: u32,
    /// Keep payout dates (dates and counts only, no names) unencrypted so
    /// reminders work while the vault is locked.
    pub background_reminders: bool,
    pub minimize_to_tray: bool,
    pub launch_at_login: bool,
    /// Last version whose "What's new" the user has seen.
    pub last_seen_version: Option<String>,
    /// Folder that holds vault.akv when the user moved it; None = app data folder.
    /// Changed only by the vault_move / vault_use_default commands.
    pub vault_dir: Option<String>,
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            language: None,
            theme: "dark".into(),
            show_recommended: true,
            offline_mode: false,
            update_mode: UpdateMode::Auto,
            auto_lock_minutes: 5,
            clipboard_clear_seconds: 30,
            notifications: true,
            notify_hour: 10,
            background_reminders: true,
            minimize_to_tray: true,
            launch_at_login: false,
            last_seen_version: None,
            vault_dir: None,
        }
    }
}

impl Settings {
    pub fn load(dir: &Path) -> Settings {
        fs::read(dir.join(SETTINGS_FILE))
            .ok()
            .and_then(|b| serde_json::from_slice(&b).ok())
            .map(Settings::sanitized)
            .unwrap_or_default()
    }

    pub fn save(&self, dir: &Path) -> std::io::Result<()> {
        fs::create_dir_all(dir)?;
        let bytes = serde_json::to_vec_pretty(self).expect("settings serialize");
        fs::write(dir.join(SETTINGS_FILE), bytes)
    }

    pub fn sanitized(mut self) -> Settings {
        self.auto_lock_minutes = self.auto_lock_minutes.min(240);
        self.clipboard_clear_seconds = self.clipboard_clear_seconds.clamp(5, 600);
        self.notify_hour = self.notify_hour.min(23);
        if !["dark", "light", "system"].contains(&self.theme.as_str()) {
            self.theme = "dark".into();
        }
        if let Some(l) = &self.language {
            if !["en", "ru", "es"].contains(&l.as_str()) {
                self.language = None;
            }
        }
        if let Some(d) = &self.vault_dir {
            if d.trim().is_empty() || !Path::new(d).is_absolute() {
                self.vault_dir = None;
            }
        }
        self
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn defaults_and_roundtrip() {
        let dir = tempfile::tempdir().unwrap();
        let s = Settings::load(dir.path());
        assert_eq!(s.clipboard_clear_seconds, 30);
        assert_eq!(s.update_mode, UpdateMode::Auto);
        let mut s2 = s.clone();
        s2.offline_mode = true;
        s2.save(dir.path()).unwrap();
        assert!(Settings::load(dir.path()).offline_mode);
    }

    #[test]
    fn partial_and_bad_values() {
        let s: Settings = serde_json::from_str(r#"{"clipboardClearSeconds":1,"language":"xx"}"#).unwrap();
        let s = s.sanitized();
        assert_eq!(s.clipboard_clear_seconds, 5);
        assert_eq!(s.language, None);
        assert_eq!(s.auto_lock_minutes, 5);
        assert_eq!(s.theme, "dark");
        assert!(s.show_recommended);
        let s: Settings = serde_json::from_str(r#"{"language":"es","vaultDir":"relative/dir"}"#).unwrap();
        let s = s.sanitized();
        assert_eq!(s.language.as_deref(), Some("es"));
        assert_eq!(s.vault_dir, None);
    }
}
