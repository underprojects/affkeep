mod crypto;
mod reminders;
mod settings;
mod shortcut;
mod vault;

use reminders::{ReminderCache, ReminderEntry};
use serde::Serialize;
use settings::Settings;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Duration;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, State, WindowEvent};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_notification::NotificationExt;
use vault::Session;

struct AppState {
    /// App data folder: settings.json, reminders.json.
    dir: PathBuf,
    /// Folder that holds vault.akv (app data folder unless the user moved it).
    vault_dir: Mutex<PathBuf>,
    session: Mutex<Option<Session>>,
    settings: Mutex<Settings>,
    reminders: Mutex<ReminderCache>,
    /// Language of the last reminder sync, for background notifications.
    lang: Mutex<String>,
}

type CmdResult<T> = Result<T, String>;

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct VaultStatus {
    exists: bool,
    unlocked: bool,
    /// Full path of vault.akv.
    path: String,
    /// The vault was moved to a custom folder that is not available now
    /// (unplugged drive, cloud folder not synced).
    missing_dir: bool,
}

impl AppState {
    fn vdir(&self) -> PathBuf {
        self.vault_dir.lock().unwrap().clone()
    }
    fn custom_vault_dir(&self) -> bool {
        self.settings.lock().unwrap().vault_dir.is_some()
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AppInfo {
    version: String,
    data_dir: String,
    /// Linux: the app can create a desktop shortcut itself.
    shortcut_available: bool,
}

fn lock_session(app: &AppHandle) {
    let state = app.state::<AppState>();
    *state.session.lock().unwrap() = None;
    let _ = app.emit("vault-locked", ());
}

fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

// ---------------------------------------------------------------- commands

#[tauri::command]
fn app_info(app: AppHandle, state: State<'_, AppState>) -> AppInfo {
    AppInfo {
        version: app.package_info().version.to_string(),
        data_dir: state.dir.display().to_string(),
        shortcut_available: shortcut::available(),
    }
}

#[tauri::command]
fn vault_status(state: State<'_, AppState>) -> VaultStatus {
    let dir = state.vdir();
    VaultStatus {
        exists: vault::exists(&dir),
        unlocked: state.session.lock().unwrap().is_some(),
        path: vault::vault_path(&dir).display().to_string(),
        missing_dir: state.custom_vault_dir() && !dir.is_dir(),
    }
}

#[tauri::command]
async fn vault_create(state: State<'_, AppState>, password: String) -> CmdResult<String> {
    let dir = state.vdir();
    if state.custom_vault_dir() && !dir.is_dir() {
        return Err(format!("Vault folder not found: {}", dir.display()));
    }
    let session = tauri::async_runtime::spawn_blocking(move || vault::create(&dir, &password))
        .await
        .map_err(err)?
        .map_err(err)?;
    *state.session.lock().unwrap() = Some(session);
    Ok(vault::EMPTY_VAULT.to_string())
}

#[tauri::command]
async fn vault_unlock(state: State<'_, AppState>, password: String) -> CmdResult<String> {
    let dir = state.vdir();
    let result = tauri::async_runtime::spawn_blocking(move || {
        let r = vault::unlock(&dir, &password);
        if r.is_err() {
            // Slow down online guessing a little more.
            std::thread::sleep(Duration::from_millis(600));
        }
        r
    })
    .await
    .map_err(err)?
    .map_err(err)?;
    let (session, text) = result;
    *state.session.lock().unwrap() = Some(session);
    Ok(text.to_string())
}

#[tauri::command]
fn vault_save(state: State<'_, AppState>, data: String) -> CmdResult<()> {
    let guard = state.session.lock().unwrap();
    let session = guard.as_ref().ok_or_else(|| err(vault::VaultError::Locked))?;
    vault::save(&state.vdir(), session, &data).map_err(err)
}

#[tauri::command]
fn vault_lock(app: AppHandle) {
    lock_session(&app);
}

#[tauri::command]
async fn vault_change_password(
    state: State<'_, AppState>,
    old_password: String,
    new_password: String,
) -> CmdResult<()> {
    if state.session.lock().unwrap().is_none() {
        return Err(err(vault::VaultError::Locked));
    }
    let dir = state.vdir();
    let session = tauri::async_runtime::spawn_blocking(move || {
        vault::change_password(&dir, &old_password, &new_password)
    })
    .await
    .map_err(err)?
    .map_err(err)?;
    *state.session.lock().unwrap() = Some(session);
    Ok(())
}

/// Copies the (already encrypted) vault file to a path the user picked.
#[tauri::command]
fn vault_export(state: State<'_, AppState>, path: String) -> CmdResult<()> {
    if state.session.lock().unwrap().is_none() {
        return Err(err(vault::VaultError::Locked));
    }
    std::fs::copy(vault::vault_path(&state.vdir()), PathBuf::from(path))
        .map(|_| ())
        .map_err(err)
}

/// Restores a backup: verifies it decrypts with `password`, then replaces
/// the current vault (the old one is kept as vault.akv.bak).
#[tauri::command]
async fn vault_import(
    state: State<'_, AppState>,
    path: String,
    password: String,
) -> CmdResult<String> {
    let dir = state.vdir();
    let (session, text) = tauri::async_runtime::spawn_blocking(move || {
        let src = PathBuf::from(path);
        let (session, text) = vault::unlock_file(&src, &password)?;
        let bytes = std::fs::read(&src)?;
        vault::atomic_write(&vault::vault_path(&dir), &bytes)?;
        Ok::<_, vault::VaultError>((session, text))
    })
    .await
    .map_err(err)?
    .map_err(err)?;
    *state.session.lock().unwrap() = Some(session);
    Ok(text.to_string())
}

/// Opens the system file manager with vault.akv selected.
#[tauri::command]
fn vault_reveal(state: State<'_, AppState>) -> CmdResult<()> {
    let dir = state.vdir();
    let file = vault::vault_path(&dir);
    if file.exists() {
        tauri_plugin_opener::reveal_item_in_dir(file).map_err(err)
    } else {
        tauri_plugin_opener::open_path(dir.display().to_string(), None::<&str>).map_err(err)
    }
}

fn set_vault_dir(state: &AppState, new_dir: PathBuf, custom: bool) -> CmdResult<()> {
    let mut s = state.settings.lock().unwrap().clone();
    s.vault_dir = if custom { Some(new_dir.display().to_string()) } else { None };
    s.save(&state.dir).map_err(err)?;
    *state.settings.lock().unwrap() = s;
    *state.vault_dir.lock().unwrap() = new_dir;
    Ok(())
}

/// Moves the vault into `dir` (a folder the user picked), or back to the
/// app data folder when `dir` is None. Requires an unlocked vault.
#[tauri::command]
fn vault_move(state: State<'_, AppState>, dir: Option<String>) -> CmdResult<String> {
    if state.session.lock().unwrap().is_none() {
        return Err(err(vault::VaultError::Locked));
    }
    let (target, custom) = match dir {
        Some(d) => {
            let p = PathBuf::from(d);
            if !p.is_absolute() || !p.is_dir() {
                return Err("Pick an existing folder".into());
            }
            (p, true)
        }
        None => (state.dir.clone(), false),
    };
    let from = state.vdir();
    if from != target {
        vault::move_to(&from, &target).map_err(|e| match e {
            vault::VaultError::Exists => "This folder already has an AffKeep vault (vault.akv). Pick another folder.".to_string(),
            other => err(other),
        })?;
    }
    set_vault_dir(&state, target.clone(), custom)?;
    Ok(vault::vault_path(&target).display().to_string())
}

/// Forgets a custom vault folder that is no longer available and goes back
/// to the app data folder. Nothing is moved or deleted.
#[tauri::command]
fn vault_use_default(state: State<'_, AppState>) -> CmdResult<()> {
    if state.session.lock().unwrap().is_some() {
        return Err("Lock the vault first".into());
    }
    let d = state.dir.clone();
    set_vault_dir(&state, d, false)
}

/// Linux: adds AffKeep to the app menu and the desktop. Returns the desktop file path.
#[tauri::command]
fn create_desktop_shortcut() -> CmdResult<String> {
    shortcut::create()
}

/// Reads a CSV file the user picked for import (max 5 MB, text only).
#[tauri::command]
fn read_import_file(path: String) -> CmdResult<String> {
    let path = PathBuf::from(path);
    let meta = std::fs::metadata(&path).map_err(err)?;
    if meta.len() > 5 * 1024 * 1024 {
        return Err("File is too large (max 5 MB)".into());
    }
    let bytes = std::fs::read(&path).map_err(err)?;
    String::from_utf8(bytes).map_err(|_| "File is not UTF-8 text. In Excel use \"CSV UTF-8\".".to_string())
}

/// Saves the CSV import template to a path the user picked (.csv only).
#[tauri::command]
fn save_csv_file(path: String, content: String) -> CmdResult<()> {
    let path = PathBuf::from(path);
    let is_csv = path
        .extension()
        .map(|e| e.eq_ignore_ascii_case("csv"))
        .unwrap_or(false);
    if !is_csv {
        return Err("Only .csv files can be saved".into());
    }
    std::fs::write(path, content).map_err(err)
}

#[tauri::command]
fn settings_get(state: State<'_, AppState>) -> Settings {
    state.settings.lock().unwrap().clone()
}

#[tauri::command]
fn settings_set(app: AppHandle, state: State<'_, AppState>, settings: Settings) -> CmdResult<Settings> {
    let mut s = settings.sanitized();
    // The vault location only changes through vault_move / vault_use_default.
    s.vault_dir = state.settings.lock().unwrap().vault_dir.clone();
    s.save(&state.dir).map_err(err)?;
    if s.background_reminders {
        let _ = state.reminders.lock().unwrap().save(&state.dir);
    } else {
        ReminderCache::remove(&state.dir);
    }
    #[cfg(desktop)]
    {
        use tauri_plugin_autostart::ManagerExt;
        let auto = app.autolaunch();
        let enabled = auto.is_enabled().unwrap_or(false);
        if s.launch_at_login && !enabled {
            let _ = auto.enable();
        } else if !s.launch_at_login && enabled {
            let _ = auto.disable();
        }
    }
    #[cfg(not(desktop))]
    let _ = app;
    *state.settings.lock().unwrap() = s.clone();
    Ok(s)
}

/// Copies text to the clipboard. For secrets (`clear = true`) the clipboard
/// is wiped after the configured delay, unless the user has copied
/// something else in the meantime. Affiliate links are not cleared.
#[tauri::command]
fn copy_text(app: AppHandle, state: State<'_, AppState>, text: String, clear: bool) -> CmdResult<u32> {
    app.clipboard().write_text(text.clone()).map_err(err)?;
    if !clear {
        return Ok(0);
    }
    let secs = state.settings.lock().unwrap().clipboard_clear_seconds;
    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(secs as u64));
        let clip = handle.clipboard();
        if clip.read_text().map(|t| t == text).unwrap_or(false) {
            let _ = clip.write_text(String::new());
        }
    });
    Ok(secs)
}

/// Receives open payout dates (dates + counts only) from the frontend.
#[tauri::command]
fn reminders_update(
    state: State<'_, AppState>,
    entries: Vec<ReminderEntry>,
    lang: String,
) -> CmdResult<()> {
    *state.lang.lock().unwrap() = lang;
    let mut cache = state.reminders.lock().unwrap();
    cache.entries = entries;
    if state.settings.lock().unwrap().background_reminders {
        cache.save(&state.dir).map_err(err)?;
    }
    Ok(())
}

// --------------------------------------------------------------- reminders

fn reminder_tick(app: &AppHandle) {
    let state = app.state::<AppState>();
    let settings = state.settings.lock().unwrap().clone();
    if !settings.notifications {
        return;
    }
    let mut cache = state.reminders.lock().unwrap();
    if let Some(n) = cache.should_notify(settings.notify_hour) {
        let lang = settings
            .language
            .clone()
            .unwrap_or_else(|| state.lang.lock().unwrap().clone());
        let body = match lang.as_str() {
            "ru" => format!("Выплат, требующих внимания: {n}. Откройте AffKeep, чтобы посмотреть."),
            "es" => format!("{n} pago(s) requieren tu atención. Abre AffKeep para verlos."),
            _ => format!("{n} payout(s) need your attention. Open AffKeep to see them."),
        };
        let _ = app
            .notification()
            .builder()
            .title("AffKeep")
            .body(body)
            .show();
        cache.mark_notified_today();
        if settings.background_reminders {
            let _ = cache.save(&state.dir);
        }
    }
}

fn start_reminder_loop(app: AppHandle) {
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(20));
        loop {
            reminder_tick(&app);
            std::thread::sleep(Duration::from_secs(10 * 60));
        }
    });
}

// -------------------------------------------------------------------- tray

fn build_tray(app: &tauri::App) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "show", "Open AffKeep", true, None::<&str>)?;
    let lock = MenuItem::with_id(app, "lock", "Lock", true, None::<&str>)?;
    let sep = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &lock, &sep, &quit])?;
    let mut builder = TrayIconBuilder::with_id("main")
        .tooltip("AffKeep")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show" => show_main(app),
            "lock" => lock_session(app),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;
    Ok(())
}

// --------------------------------------------------------------------- run

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default();

    #[cfg(desktop)]
    {
        builder = builder
            .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
                show_main(app);
            }))
            .plugin(tauri_plugin_updater::Builder::new().build())
            .plugin(tauri_plugin_autostart::init(
                tauri_plugin_autostart::MacosLauncher::LaunchAgent,
                Some(vec!["--minimized"]),
            ));
    }

    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            let settings = Settings::load(&dir);
            let vault_dir = settings
                .vault_dir
                .as_ref()
                .map(PathBuf::from)
                .unwrap_or_else(|| dir.clone());
            let reminders = if settings.background_reminders {
                ReminderCache::load(&dir)
            } else {
                ReminderCache::default()
            };
            app.manage(AppState {
                dir,
                vault_dir: Mutex::new(vault_dir),
                session: Mutex::new(None),
                settings: Mutex::new(settings),
                reminders: Mutex::new(reminders),
                lang: Mutex::new("en".into()),
            });
            build_tray(app)?;
            if std::env::args().any(|a| a == "--minimized") {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.hide();
                }
            }
            start_reminder_loop(app.handle().clone());
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let app = window.app_handle();
                let to_tray = app.state::<AppState>().settings.lock().unwrap().minimize_to_tray;
                if to_tray {
                    api.prevent_close();
                    let _ = window.hide();
                    // Hidden window = locked vault.
                    lock_session(app);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            app_info,
            vault_status,
            vault_create,
            vault_unlock,
            vault_save,
            vault_lock,
            vault_change_password,
            vault_export,
            vault_import,
            vault_reveal,
            vault_move,
            vault_use_default,
            create_desktop_shortcut,
            read_import_file,
            save_csv_file,
            settings_get,
            settings_set,
            copy_text,
            reminders_update,
        ])
        .run(tauri::generate_context!())
        .expect("error while running AffKeep");
}
