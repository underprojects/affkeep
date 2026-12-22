# Releasing AffKeep

Releases are built by GitHub Actions (`.github/workflows/release.yml`) for
Windows, macOS (Apple Silicon and Intel) and Linux. The in-app updater reads
`latest.json` from the latest published GitHub Release and only installs
updates signed with your private key.

## One-time setup: updater signing key

1. On your computer, with Node.js installed, run:

   ```bash
   npx @tauri-apps/cli signer generate -w ~/.tauri/affkeep.key
   ```

   Choose a password when asked. This creates two files:
   `~/.tauri/affkeep.key` (private, **never share or commit it**) and
   `~/.tauri/affkeep.key.pub` (public).

2. Back up the private key and its password somewhere safe (a password
   manager). If you lose it, existing users can no longer receive updates.

3. In GitHub: **Settings → Secrets and variables → Actions → New repository
   secret**, add:
   - `TAURI_SIGNING_PRIVATE_KEY`: the full content of `affkeep.key`
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: the password you chose

4. Put the content of `affkeep.key.pub` into `src-tauri/tauri.conf.json`
   at `plugins.updater.pubkey` (replace `REPLACE_WITH_UPDATER_PUBLIC_KEY`).

## Every release

1. Bump the version in **three** places to the same value, e.g. `0.2.0`:
   `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`.
2. Add a `## [0.2.0] - YYYY-MM-DD` section at the top of `CHANGELOG.md`,
   written for users. This text becomes the release notes and the
   "What's new" window in the app.
3. Merge to `main`, then start the build: **Actions → Release → Run workflow**
   (branch `main`). Pushing a tag `v0.2.0` also starts it. The tag is created
   when you publish the release.
4. Wait for the **Release** workflow (about 15–20 minutes). It creates a
   **draft** release with installers.
5. Download and try one installer, then press **Publish release**. From that
   moment users with automatic updates see "What's new" on next launch.

## Code signing (optional, later)

Unsigned builds work but show warnings (Windows SmartScreen, macOS
Gatekeeper). To remove them:

- **macOS:** Apple Developer Program ($99/year), then add the
  `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`,
  `APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID` secrets and pass them to
  `tauri-action`. See https://v2.tauri.app/distribute/sign/macos/
- **Windows:** an OV/EV code-signing certificate or Azure Trusted Signing.
  See https://v2.tauri.app/distribute/sign/windows/

## Updating "Recommended tools" without a release

Edit `links/recommended.json` on `main`. Apps that are online pick it up on
next launch. Keep `src/data/recommended.json` in sync so new installs and
offline users see the same list.

## Donation details

Wallet addresses and the GitHub Sponsors link live in `src/data/support.json`
and are shipped inside the app (never fetched remotely), so changing them
requires a new signed release. Empty addresses are hidden. The repository
"Sponsor" button is configured in `.github/FUNDING.yml`.

## Download counts

GitHub shows only running totals, so `.github/workflows/download-stats.yml`
saves them once a day to
[`downloads.csv`](https://github.com/underprojects/affkeep/blob/download-stats/downloads.csv)
on the `download-stats` branch. It reads public release counters; the app
sends nothing. To see new downloads for the last 7 days, save that file and run
`node scripts/download-stats.mjs report downloads.csv 7`.

Counts are downloads, not people. The Windows and Linux columns include
automatic updates, because the updater fetches the same installer.
