//! Encrypted vault storage on disk.
//!
//! The whole vault (networks, links, logins, payouts) is one JSON document
//! encrypted as a single blob, like KeePass does. Nothing sensitive is ever
//! written unencrypted. Writes are atomic (temp file + rename) and the
//! previous version is kept as `vault.akv.bak`.

use crate::crypto::{self, CryptoError, Header, Key};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use zeroize::Zeroizing;

pub const VAULT_FILE: &str = "vault.akv";
pub const BACKUP_FILE: &str = "vault.akv.bak";

/// An unlocked vault: the derived key stays in memory (zeroized on drop),
/// the password itself is never stored.
pub struct Session {
    pub key: Key,
    pub header: Header,
}

#[derive(Debug, thiserror::Error)]
pub enum VaultError {
    #[error(transparent)]
    Crypto(#[from] CryptoError),
    #[error("file error: {0}")]
    Io(#[from] std::io::Error),
    #[error("vault already exists")]
    Exists,
    #[error("vault not found")]
    Missing,
    #[error("vault is locked")]
    Locked,
    #[error("password is too short (minimum 8 characters)")]
    WeakPassword,
    #[error("vault content is not valid JSON")]
    BadJson,
}

pub fn vault_path(dir: &Path) -> PathBuf {
    dir.join(VAULT_FILE)
}

pub fn exists(dir: &Path) -> bool {
    vault_path(dir).exists()
}

/// Moves vault.akv (and its .bak) from one folder to another.
/// Refuses to overwrite an existing vault; the copy is verified before the
/// originals are removed.
pub fn move_to(from: &Path, to: &Path) -> Result<(), VaultError> {
    if from == to {
        return Ok(());
    }
    if exists(to) {
        return Err(VaultError::Exists);
    }
    let bytes = fs::read(vault_path(from)).map_err(|_| VaultError::Missing)?;
    fs::create_dir_all(to)?;
    atomic_write(&vault_path(to), &bytes)?;
    if fs::read(vault_path(to))? != bytes {
        let _ = fs::remove_file(vault_path(to));
        return Err(VaultError::Io(std::io::Error::other("copy verification failed")));
    }
    let bak_from = from.join(BACKUP_FILE);
    if bak_from.exists() {
        let _ = fs::copy(&bak_from, to.join(BACKUP_FILE));
        let _ = fs::remove_file(&bak_from);
    }
    fs::remove_file(vault_path(from))?;
    Ok(())
}

pub const EMPTY_VAULT: &str = r#"{"version":1,"networks":[],"payouts":[]}"#;

fn check_password(pw: &str) -> Result<(), VaultError> {
    if pw.chars().count() < 8 {
        return Err(VaultError::WeakPassword);
    }
    Ok(())
}

fn check_json(data: &str) -> Result<(), VaultError> {
    serde_json::from_str::<serde_json::Value>(data)
        .map(|_| ())
        .map_err(|_| VaultError::BadJson)
}

/// Writes bytes atomically: temp file, fsync, keep previous as .bak, rename.
pub fn atomic_write(path: &Path, bytes: &[u8]) -> Result<(), VaultError> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let tmp = path.with_extension("tmp");
    {
        let mut f = fs::File::create(&tmp)?;
        f.write_all(bytes)?;
        f.sync_all()?;
    }
    if path.exists() && path.file_name().map(|n| n == VAULT_FILE).unwrap_or(false) {
        let _ = fs::copy(path, path.with_file_name(BACKUP_FILE));
    }
    fs::rename(&tmp, path)?;
    Ok(())
}

pub fn create(dir: &Path, password: &str) -> Result<Session, VaultError> {
    check_password(password)?;
    if exists(dir) {
        return Err(VaultError::Exists);
    }
    let header = Header::new_random();
    let key = crypto::derive_key(password, &header)?;
    let file = crypto::seal(&key, &header, EMPTY_VAULT.as_bytes());
    atomic_write(&vault_path(dir), &file)?;
    Ok(Session { key, header })
}

/// Decrypts a vault file with a password. Returns the session and plaintext.
pub fn unlock_file(path: &Path, password: &str) -> Result<(Session, Zeroizing<String>), VaultError> {
    if !path.exists() {
        return Err(VaultError::Missing);
    }
    let file = fs::read(path)?;
    let (header, _) = crypto::read_header(&file)?;
    let key = crypto::derive_key(password, &header)?;
    let plain = crypto::open(&key, &file)?;
    let text = String::from_utf8(plain.to_vec()).map_err(|_| VaultError::BadJson)?;
    Ok((Session { key, header }, Zeroizing::new(text)))
}

pub fn unlock(dir: &Path, password: &str) -> Result<(Session, Zeroizing<String>), VaultError> {
    unlock_file(&vault_path(dir), password)
}

pub fn save(dir: &Path, session: &Session, data: &str) -> Result<(), VaultError> {
    check_json(data)?;
    let file = crypto::seal(&session.key, &session.header, data.as_bytes());
    atomic_write(&vault_path(dir), &file)
}

/// Re-encrypts the vault with a new password and a fresh salt.
pub fn change_password(
    dir: &Path,
    old_password: &str,
    new_password: &str,
) -> Result<Session, VaultError> {
    check_password(new_password)?;
    let (_, plain) = unlock(dir, old_password)?;
    let header = Header::new_random();
    let key = crypto::derive_key(new_password, &header)?;
    let session = Session { key, header };
    save(dir, &session, &plain)?;
    Ok(session)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn create_unlock_save_cycle() {
        let dir = tempfile::tempdir().unwrap();
        assert!(matches!(create(dir.path(), "short"), Err(VaultError::WeakPassword)));
        let s = create(dir.path(), "password123").unwrap();
        assert!(matches!(create(dir.path(), "password123"), Err(VaultError::Exists)));
        // move to another folder and back
        let other = tempfile::tempdir().unwrap();
        let sub = other.path().join("AffKeep");
        move_to(dir.path(), &sub).unwrap();
        assert!(!exists(dir.path()) && exists(&sub));
        assert!(unlock(&sub, "password123").is_ok());
        create(dir.path(), "password123").unwrap();
        assert!(matches!(move_to(&sub, dir.path()), Err(VaultError::Exists)));
        fs::remove_file(vault_path(dir.path())).unwrap();
        move_to(&sub, dir.path()).unwrap();
        save(dir.path(), &s, r#"{"version":1,"networks":[{"name":"X"}],"payouts":[]}"#).unwrap();
        assert!(dir.path().join(BACKUP_FILE).exists());
        let (_, text) = unlock(dir.path(), "password123").unwrap();
        assert!(text.contains("\"X\""));
        assert!(unlock(dir.path(), "wrongpassword").is_err());
        assert!(save(dir.path(), &s, "not json").is_err());
        // Plaintext must never be on disk.
        let raw = fs::read(vault_path(dir.path())).unwrap();
        assert!(!raw.windows(3).any(|w| w == b"\"X\""));
    }

    #[test]
    fn change_password_works() {
        let dir = tempfile::tempdir().unwrap();
        let s = create(dir.path(), "password123").unwrap();
        save(dir.path(), &s, r#"{"a":1}"#).unwrap();
        change_password(dir.path(), "password123", "new-password-456").unwrap();
        assert!(unlock(dir.path(), "password123").is_err());
        let (_, text) = unlock(dir.path(), "new-password-456").unwrap();
        assert_eq!(&*text, r#"{"a":1}"#);
    }
}
