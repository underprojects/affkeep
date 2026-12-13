# AffKeep

**An open-source desktop vault for affiliate marketers.** Keep every partner
network in one place: login page, login and password, your own affiliate links
with a one-click Copy button, and a payout calendar that reminds you when it is
time to request a withdrawal.

Windows · macOS · Linux. Free. Your data never leaves your computer.

**Website: [affkeep.com](https://affkeep.com)**

## Why

Many affiliate networks keep your earnings on their balance until you request a
payout, and each one has its own hold period, minimum threshold and payout
days. With ten or twenty networks it is easy to forget where you already
requested money this month. AffKeep tracks that for you.

## Features

- **Encrypted vault.** Everything (networks, logins, passwords, links, payout
  history) is stored in one file encrypted with your master password
  (Argon2id + XChaCha20-Poly1305). See [SECURITY.md](SECURITY.md).
- **Network cards.** Login page (opens in your browser), login and password
  with copy buttons, any number of affiliate links with labels and notes,
  hold period, payout threshold, currency and payout methods.
- **Import from CSV.** Move your spreadsheet in: columns are matched
  automatically, with a preview and duplicate handling.
- **Payout schedule.** Monthly on chosen days (e.g. 1st and 15th), weekly,
  every N days, or none. Networks that pay automatically are supported too.
- **"Money in transit" view and calendar.** The calendar shows a count and coloured
  status bar per day and lets you mark many payouts as requested at once.
  The main screen lists what is ready to request, what you are
  waiting for (overdue first), what is accruing, what is coming in the next
  two weeks, and what you received this month.
- **Clear statuses.** Accruing, Ready to request, Requested, Received and
  Overdue, driven by your balance, threshold and each network's payout
  period. See the [user guide](docs/USER_GUIDE.md).
- **Reminders.** Desktop notifications once a day when payouts are due, also
  while the app sits in the tray and the vault is locked.
- **Password generator.** Uppercase, lowercase, digits and symbols, length up
  to 64, at least one character of each chosen kind, strength meter.
- **Safety details.** Auto-lock on inactivity, copied passwords are wiped from
  the clipboard after 30 seconds, encrypted backup and restore.
- **Updates.** Automatic (check on launch and show "What's new") or manual.
  Offline mode turns off every network request.
- **Languages.** English, Spanish and Russian. More can be added in `src/lib/i18n.ts`.

## Free forever

AffKeep is completely free: no Pro version, no subscriptions, no license
checks, and future features such as API connectors will be free as well (see
[ROADMAP.md](ROADMAP.md)).

The project is supported by:

- **Clearly labeled partner links** in "Recommended tools" (marked *partner*).
  Using them costs you nothing extra.
- **Donations** via GitHub Sponsors or crypto ("About → Support the project").

## How to use it

Read the [user guide](docs/USER_GUIDE.md) ([на русском](docs/USER_GUIDE.ru.md), [en español](docs/USER_GUIDE.es.md)): network fields, payout statuses
(Upcoming, Accruing, Ready to request, Requested, Received, Overdue) and how
reminders work.

## Download

Get the installer for your system from [affkeep.com](https://affkeep.com) or
directly from the
[Releases page](https://github.com/underprojects/affkeep/releases/latest)
(the website links to the same files).

> The first builds are not code-signed yet. Windows SmartScreen may show
> "Windows protected your PC": click **More info → Run anyway**. On macOS,
> right-click the app and choose **Open** the first time.

## Privacy and network use

AffKeep works fully offline. It only goes online for two optional things, and
both are disabled by **Settings → Offline mode**:

1. Checking GitHub Releases for a new version.
2. Refreshing the "Recommended tools" list from
   [`links/recommended.json`](links/recommended.json) in this repository.

There is no telemetry, no account and no cloud sync. Links always open in your
system browser. Items in "Recommended tools" are partner links and are marked
as such; they help fund development.

## Build from source

Requirements: [Node.js 22+](https://nodejs.org), [Rust](https://rustup.rs) and
the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS.

```bash
npm install
npm run tauri dev     # run in development
npm test              # frontend tests
cd src-tauri && cargo test   # crypto and storage tests
npm run tauri build   # build an installer
```

Project layout:

```
src/                 React + TypeScript UI
  lib/schedule.ts    payout schedule logic (unit tested)
  lib/i18n.ts        translations
src-tauri/src/
  crypto.rs          vault encryption (unit tested)
  vault.rs           encrypted file storage, backup, password change
  reminders.rs       background notifications
  settings.rs        non-secret settings
links/               remotely updatable "Recommended tools" list
docs/RELEASING.md    how to publish a release
```

## License

[AGPL-3.0](LICENSE). Website: [affkeep.com](https://affkeep.com).
Looking for affiliate programs? See the catalog on our partner site
[onlinemm.org](https://onlinemm.org/affiliate-programs/?utm_source=affkeep&utm_medium=github&utm_campaign=readme).
