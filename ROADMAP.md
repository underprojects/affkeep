# Roadmap

AffKeep is free and open source, and every feature below will be free too.
There is no Pro version and there are no license checks.

Versions and order can change based on feedback. Ideas and requests: open an
issue on GitHub.

## Done (v0.1 – v0.2)

- Encrypted vault, partner network cards, affiliate links with Copy.
- Payout schedules, calendar, desktop reminders, requested / received statuses.
- Manual balance entry per network: reaching the threshold makes it Ready to request.
- Password generator, backup and restore, signed auto-updates.
- English, Russian and Spanish interface and user guides.

## v0.3: payouts and everyday use

- **Payout and income tracker.** Mark each payout as received or delayed, enter
  the amount actually received, and see income charts per month and per network.
  Answers the main question: who owes me how much.
- **Smarter reminders.** Desktop notifications such as "payout from X is expected
  tomorrow", "balance not updated for 14 days", "password older than 180 days".
  Each type can be turned off.
- **Link checker.** Check that your affiliate links still work (no 404, no
  broken redirect), on demand or on a schedule, with a list of broken links.
- **Tags and folders.** Group networks by niche (gambling, crypto, hosting,
  VPN and so on) and filter by tag.
- **Network templates in one click.** Ready cards for popular partner networks
  with login URL, payout threshold, hold period and payout days prefilled. Kept
  up to date from this repository. Templates may include the network's signup
  link with our referral code, clearly labeled.

## v0.4 – v0.5: automation and money

- **Free API connectors for balances.** Affise, CAKE and Admitad first, then
  Impact, CJ and Awin. Balances and payout statuses update automatically, so
  manual entry becomes optional. API keys are stored in the encrypted vault,
  connectors are opt-in per network and are off in offline mode.
- **Multi-currency.** Automatic conversion to your main currency and a single
  "total to be paid" figure. Exchange rates are optional and respect offline mode.
- **Expenses and ROI.** Enter traffic costs per network and see profit and ROI.
- **2FA codes (TOTP) inside the card.** Many networks require 2FA: keep the
  secret in the vault and see the current code next to the login, like an
  authenticator app.
- **Browser extension.** Fill in the login form of a network's dashboard from
  the vault, with a confirmation from the desktop app.
- **Encrypted backup and sync through your own folder.** Keep the vault in
  Dropbox, Google Drive, Syncthing or any synced folder, with safe handling of
  changes from two computers. No AffKeep server and no account.
- **CSV export of payout history** for accounting.

## v1: growth

- **Offers catalog inside the app.** Browse affiliate programs from the
  onlinemm.org catalog with filters by niche and GEO. Sponsored entries are
  always labeled. Can be hidden in Settings and is off in offline mode.
- **Tax report.** Export income for the year to CSV or PDF, per network and
  currency.
- **Polished visual design** and more interface languages (contributions
  welcome, see `src/lib/i18n.ts`).

## Later

- **Telegram bot** with payout reminders (optional, opt-in).
- **Mobile companion** for viewing balances and getting notifications
  (read-only at first).

## Principles

- Your data stays on your device and is encrypted. Anything that goes online
  (API connectors, link checker, exchange rates, catalog, templates updates)
  is optional and disabled by offline mode.
- Partner and sponsored links are always clearly labeled.
