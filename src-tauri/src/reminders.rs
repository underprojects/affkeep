//! Background payout reminders.
//!
//! The frontend computes which dates need attention (payout ready to
//! request, or a requested payout past its payout period) and sends only
//! `{date, count}` pairs here: no network names, links or amounts. That lets
//! the app remind the user while the vault is locked or the window is
//! hidden in the tray, without storing anything sensitive unencrypted.

use chrono::{Local, NaiveDate, Timelike};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;

pub const REMINDERS_FILE: &str = "reminders.json";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ReminderEntry {
    /// YYYY-MM-DD
    pub date: String,
    pub count: u32,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct ReminderCache {
    pub entries: Vec<ReminderEntry>,
    pub last_notified: Option<String>,
}

impl ReminderCache {
    pub fn load(dir: &Path) -> ReminderCache {
        fs::read(dir.join(REMINDERS_FILE))
            .ok()
            .and_then(|b| serde_json::from_slice(&b).ok())
            .unwrap_or_default()
    }

    pub fn save(&self, dir: &Path) -> std::io::Result<()> {
        fs::create_dir_all(dir)?;
        fs::write(dir.join(REMINDERS_FILE), serde_json::to_vec(self).unwrap())
    }

    pub fn remove(dir: &Path) {
        let _ = fs::remove_file(dir.join(REMINDERS_FILE));
    }

    /// Number of open payouts due on or before `today`.
    pub fn due_count(&self, today: NaiveDate) -> u32 {
        self.entries
            .iter()
            .filter(|e| {
                NaiveDate::parse_from_str(&e.date, "%Y-%m-%d")
                    .map(|d| d <= today)
                    .unwrap_or(false)
            })
            .map(|e| e.count)
            .sum()
    }

    /// Returns the count to notify about now, if a notification is due:
    /// once per day, after `notify_hour`, only when something is open.
    pub fn should_notify(&self, notify_hour: u32) -> Option<u32> {
        let now = Local::now();
        let today = now.date_naive();
        if now.hour() < notify_hour {
            return None;
        }
        let today_s = today.format("%Y-%m-%d").to_string();
        if self.last_notified.as_deref() == Some(today_s.as_str()) {
            return None;
        }
        match self.due_count(today) {
            0 => None,
            n => Some(n),
        }
    }

    pub fn mark_notified_today(&mut self) {
        self.last_notified = Some(Local::now().date_naive().format("%Y-%m-%d").to_string());
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn counts_only_past_and_today() {
        let c = ReminderCache {
            entries: vec![
                ReminderEntry { date: "2026-01-01".into(), count: 2 },
                ReminderEntry { date: "2026-01-10".into(), count: 1 },
                ReminderEntry { date: "bad".into(), count: 5 },
            ],
            last_notified: None,
        };
        let d = NaiveDate::from_ymd_opt(2026, 1, 10).unwrap();
        assert_eq!(c.due_count(d), 3);
        let d = NaiveDate::from_ymd_opt(2026, 1, 9).unwrap();
        assert_eq!(c.due_count(d), 2);
    }
}
