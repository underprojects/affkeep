//! Vault file encryption.
//!
//! File layout (all integers little-endian):
//!
//! ```text
//! MAGIC (8 bytes "AFFKEEP\x01")
//! header_len (u32)
//! header (JSON: format version, KDF name, Argon2id parameters, base64 salt)
//! nonce (24 bytes, random per write)
//! ciphertext + Poly1305 tag (XChaCha20-Poly1305)
//! ```
//!
//! The key is derived from the master password with Argon2id. The magic,
//! header length and header are passed as associated data, so the KDF
//! parameters and salt cannot be tampered with without detection.
//! See SECURITY.md for the full description.

use argon2::{Algorithm, Argon2, Params, Version};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use chacha20poly1305::aead::rand_core::RngCore;
use chacha20poly1305::aead::{Aead, AeadCore, KeyInit, OsRng, Payload};
use chacha20poly1305::{XChaCha20Poly1305, XNonce};
use serde::{Deserialize, Serialize};
use zeroize::Zeroizing;

pub const MAGIC: &[u8; 8] = b"AFFKEEP\x01";
pub const NONCE_LEN: usize = 24;
pub const SALT_LEN: usize = 16;
pub const KEY_LEN: usize = 32;

/// Default Argon2id cost: 64 MiB memory, 3 passes, 1 lane.
pub const DEFAULT_M_KIB: u32 = 64 * 1024;
pub const DEFAULT_T: u32 = 3;
pub const DEFAULT_P: u32 = 1;

pub type Key = Zeroizing<[u8; KEY_LEN]>;

#[derive(Debug, thiserror::Error)]
pub enum CryptoError {
    #[error("not an AffKeep vault file")]
    BadFormat,
    #[error("unsupported vault version")]
    UnsupportedVersion,
    #[error("wrong password or the file is damaged")]
    Decrypt,
    #[error("key derivation failed")]
    Kdf,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Header {
    pub v: u32,
    pub kdf: String,
    pub m_kib: u32,
    pub t: u32,
    pub p: u32,
    pub salt: String,
}

impl Header {
    pub fn new_random() -> Self {
        Self::with_params(DEFAULT_M_KIB, DEFAULT_T, DEFAULT_P)
    }

    pub fn with_params(m_kib: u32, t: u32, p: u32) -> Self {
        let mut salt = [0u8; SALT_LEN];
        OsRng.fill_bytes(&mut salt);
        Header {
            v: 1,
            kdf: "argon2id".into(),
            m_kib,
            t,
            p,
            salt: B64.encode(salt),
        }
    }

    /// Rejects headers that are malformed or would make key derivation
    /// unreasonably expensive (protects against crafted files).
    fn validate(&self) -> Result<Vec<u8>, CryptoError> {
        if self.v != 1 || self.kdf != "argon2id" {
            return Err(CryptoError::UnsupportedVersion);
        }
        if !(8 * 1024..=1024 * 1024).contains(&self.m_kib)
            || !(1..=10).contains(&self.t)
            || !(1..=4).contains(&self.p)
        {
            return Err(CryptoError::BadFormat);
        }
        let salt = B64.decode(&self.salt).map_err(|_| CryptoError::BadFormat)?;
        if salt.len() < SALT_LEN {
            return Err(CryptoError::BadFormat);
        }
        Ok(salt)
    }
}

pub fn derive_key(password: &str, header: &Header) -> Result<Key, CryptoError> {
    let salt = header.validate()?;
    let params =
        Params::new(header.m_kib, header.t, header.p, Some(KEY_LEN)).map_err(|_| CryptoError::Kdf)?;
    let argon = Argon2::new(Algorithm::Argon2id, Version::V0x13, params);
    let mut key: Key = Zeroizing::new([0u8; KEY_LEN]);
    argon
        .hash_password_into(password.as_bytes(), &salt, key.as_mut())
        .map_err(|_| CryptoError::Kdf)?;
    Ok(key)
}

fn aad_for(header: &Header) -> Vec<u8> {
    let header_bytes = serde_json::to_vec(header).expect("header serializes");
    let mut aad = Vec::with_capacity(MAGIC.len() + 4 + header_bytes.len());
    aad.extend_from_slice(MAGIC);
    aad.extend_from_slice(&(header_bytes.len() as u32).to_le_bytes());
    aad.extend_from_slice(&header_bytes);
    aad
}

/// Encrypts `plaintext` into a complete vault file.
pub fn seal(key: &Key, header: &Header, plaintext: &[u8]) -> Vec<u8> {
    let cipher = XChaCha20Poly1305::new(key.as_ref().into());
    let nonce = XChaCha20Poly1305::generate_nonce(&mut OsRng);
    let aad = aad_for(header);
    let ct = cipher
        .encrypt(&nonce, Payload { msg: plaintext, aad: &aad })
        .expect("encryption cannot fail for in-memory buffers");
    let mut out = aad;
    out.extend_from_slice(&nonce);
    out.extend_from_slice(&ct);
    out
}

/// Reads only the header of a vault file (no password needed).
pub fn read_header(file: &[u8]) -> Result<(Header, usize), CryptoError> {
    if file.len() < MAGIC.len() + 4 || &file[..MAGIC.len()] != MAGIC {
        return Err(CryptoError::BadFormat);
    }
    let len_bytes: [u8; 4] = file[8..12].try_into().map_err(|_| CryptoError::BadFormat)?;
    let hlen = u32::from_le_bytes(len_bytes) as usize;
    if hlen > 4096 || file.len() < 12 + hlen + NONCE_LEN + 16 {
        return Err(CryptoError::BadFormat);
    }
    let header: Header =
        serde_json::from_slice(&file[12..12 + hlen]).map_err(|_| CryptoError::BadFormat)?;
    header.validate()?;
    Ok((header, 12 + hlen))
}

/// Decrypts a complete vault file with an already derived key.
pub fn open(key: &Key, file: &[u8]) -> Result<Zeroizing<Vec<u8>>, CryptoError> {
    let (_, aad_len) = read_header(file)?;
    let aad = &file[..aad_len];
    let nonce = XNonce::from_slice(&file[aad_len..aad_len + NONCE_LEN]);
    let ct = &file[aad_len + NONCE_LEN..];
    let cipher = XChaCha20Poly1305::new(key.as_ref().into());
    cipher
        .decrypt(nonce, Payload { msg: ct, aad })
        .map(Zeroizing::new)
        .map_err(|_| CryptoError::Decrypt)
}

#[cfg(test)]
mod tests {
    use super::*;

    // Small parameters keep tests fast; production uses the defaults.
    fn test_header() -> Header {
        Header::with_params(8 * 1024, 1, 1)
    }

    #[test]
    fn roundtrip() {
        let h = test_header();
        let key = derive_key("correct horse battery staple", &h).unwrap();
        let file = seal(&key, &h, b"{\"hello\":1}");
        let (h2, _) = read_header(&file).unwrap();
        assert_eq!(h, h2);
        let key2 = derive_key("correct horse battery staple", &h2).unwrap();
        assert_eq!(&open(&key2, &file).unwrap()[..], b"{\"hello\":1}");
    }

    #[test]
    fn wrong_password_fails() {
        let h = test_header();
        let key = derive_key("right", &h).unwrap();
        let file = seal(&key, &h, b"secret");
        let bad = derive_key("wrong", &h).unwrap();
        assert!(matches!(open(&bad, &file), Err(CryptoError::Decrypt)));
    }

    #[test]
    fn tampered_header_fails() {
        let h = test_header();
        let key = derive_key("pw", &h).unwrap();
        let mut file = seal(&key, &h, b"secret");
        // Flip a byte inside the header JSON (the salt), keeping JSON valid-ish.
        let pos = file.iter().position(|&b| b == b'"').unwrap() + 1;
        file[pos] ^= 0x01;
        assert!(open(&key, &file).is_err());
    }

    #[test]
    fn tampered_ciphertext_fails() {
        let h = test_header();
        let key = derive_key("pw", &h).unwrap();
        let mut file = seal(&key, &h, b"secret data");
        let last = file.len() - 1;
        file[last] ^= 0xff;
        assert!(matches!(open(&key, &file), Err(CryptoError::Decrypt)));
    }

    #[test]
    fn fresh_nonce_and_salt() {
        let h1 = Header::with_params(8 * 1024, 1, 1);
        let h2 = Header::with_params(8 * 1024, 1, 1);
        assert_ne!(h1.salt, h2.salt);
        let key = derive_key("pw", &h1).unwrap();
        assert_ne!(seal(&key, &h1, b"x"), seal(&key, &h1, b"x"));
    }

    #[test]
    fn rejects_garbage_and_huge_params() {
        assert!(read_header(b"not a vault").is_err());
        let mut h = test_header();
        h.m_kib = 8 * 1024 * 1024; // 8 GiB
        assert!(derive_key("pw", &h).is_err());
    }
}
