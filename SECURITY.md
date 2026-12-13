# Security

AffKeep stores partner network logins and passwords, so the design goal is
simple: **nothing sensitive is ever written to disk unencrypted, and nothing
leaves your computer.**

## Encryption scheme

| Part | Choice |
| --- | --- |
| Key derivation | Argon2id (RFC 9106), 64 MiB memory, 3 iterations, 1 lane, 16-byte random salt |
| Cipher | XChaCha20-Poly1305 (authenticated encryption), 256-bit key, 192-bit random nonce per write |
| Libraries | [`argon2`](https://crates.io/crates/argon2) and [`chacha20poly1305`](https://crates.io/crates/chacha20poly1305) from RustCrypto (pure Rust, widely used, audited by NCC Group) |
| Randomness | Operating system CSPRNG (`OsRng`) |

The whole vault (all networks, links, logins, passwords, notes and payout
history) is serialized as one JSON document and encrypted as a single blob,
the same approach KeePass uses. This hides not only passwords but also which
networks you work with and how much you earn.

### File format (`vault.akv`)

```
"AFFKEEP\x01"            8 bytes, magic + format version
header length            u32 little-endian
header                   JSON: {v, kdf, m_kib, t, p, salt}
nonce                    24 bytes
ciphertext + tag         XChaCha20-Poly1305
```

The magic, header length and header are passed to the cipher as associated
data, so any change to the KDF parameters or salt makes decryption fail.
Headers with unreasonable KDF parameters are rejected before key derivation
to prevent crafted files from exhausting memory.

### In memory

- The master password is used once to derive the key and is not stored.
- The derived key lives only in the Rust process and is zeroized when the
  vault is locked (`zeroize`).
- The vault locks after inactivity (default 5 minutes), from the tray menu,
  and whenever the window is hidden to the tray.

### On disk

| File | Content | Encrypted |
| --- | --- | --- |
| `vault.akv` | everything sensitive | yes |
| `vault.akv.bak` | previous version of the vault | yes |
| `settings.json` | language, timers, update mode | no (nothing secret) |
| `reminders.json` | payout **dates and counts only** (no names, links or amounts), so reminders work while locked | no; disable in Settings to keep it in memory only |

Writes are atomic (temporary file, fsync, rename), so a crash cannot leave a
half-written vault.

### Clipboard

Passwords are copied through the Rust side and the clipboard is cleared after
30 seconds (configurable) if it still contains the copied value. The web view
has no permission to read the clipboard.

### Application hardening

- Strict Content Security Policy; the UI can only connect to the app itself
  and `raw.githubusercontent.com` (recommended links).
- Minimal Tauri capabilities: no file system or shell access from the UI.
- External links open only in the system browser and only for `http(s)` URLs.
- The remote "Recommended tools" file is strictly validated (https only,
  limited fields and lengths) and falls back to the bundled copy.
- Updates are signed (minisign / Ed25519); the app refuses an update whose
  signature does not match the public key built into it.

## What AffKeep does not protect against

- Malware or a keylogger already running on your computer.
- A weak master password. Use a long passphrase; Argon2id slows down guessing
  but cannot make `12345678` safe.
- A forgotten master password. There is no recovery by design. Keep an
  encrypted backup and remember its password.

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's
[private vulnerability reporting](https://github.com/underprojects/affkeep/security/advisories/new)
for this repository. We aim to respond within 7 days.
