# Changelog

All notable changes to AffKeep are listed here. The app shows the section of
the installed version once after an update ("What's new"), so write entries
for users, in plain language.

## [0.2.1] - 2026-12-13
Minor fixes and polish.
- New app icon: a gold coin on the AffKeep shield.
- Cleaner first launch and lock screens: a welcome title, no extra label above the password field, tighter spacing.
- More natural Russian wording throughout the app.
- User guide in Russian. The "User guide" link opens it in your interface language (English, Russian or Spanish).

## [0.2.0] - 2026-12-13
- Spanish language (Settings → Appearance → Language) and a user guide in Spanish.
- Link fields start with https:// already filled in. Addresses typed without it get it added automatically.
- Windows installer: choose to install for you or for all users, pick the install folder, create a desktop shortcut.
- Linux: Settings → Desktop shortcut adds AffKeep to the app menu and the desktop (useful for the AppImage).
- Settings → Vault file: see where your encrypted vault is stored, open its folder, or move it to another folder or disk.
- Cleaner main screen: Recommended tools stay only in the sidebar.
- Centered "add your first network" screen with Add and Import buttons.
- CSV import is no longer listed under Backup (it lives in Networks and on the empty main screen).

## [0.1.0] - 2026-12-13
- First public version.
- Encrypted vault (Argon2id + XChaCha20-Poly1305) protected by a master password.
- Partner network cards: login page, login and password, your affiliate links with a Copy button.
- Payout schedule per network, calendar and "Request now" list with requested / received statuses.
- Strong password generator (system secure random, length and character options, strength meter).
- Desktop reminders, tray mode, auto-lock, clipboard auto-clear.
- Resizable window with a layout that adapts down to 720×520.
- Dark and light themes (or follow the system), Inter font, status colors across the app.
- Option to hide the Recommended tools block in Settings.
- Encrypted backup and restore.
- Payout statuses: Upcoming, Accruing, Ready to request, Requested, Received, Overdue.
- Manual balance entry: reaching the threshold makes a network Ready to request.
- Payout period per network: requested payouts become Overdue when it passes.
- User guide (docs/USER_GUIDE.md).
- Import networks from CSV (Google Sheets, Excel) with column matching, preview and duplicate handling; downloadable template.
- Calendar days show a count and status-coloured bar; day panel grouped by status with "Mark selected as requested".
- "Support the project" section in About.
- About: official website affkeep.com and a "Find affiliate programs" catalog link.
- Automatic or manual updates, offline mode.
- English and Russian interface.
