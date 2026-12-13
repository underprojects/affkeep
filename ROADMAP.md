# Roadmap

AffKeep is free and open source, and every feature below will be free too.
There is no Pro version and there are no license checks.

## v0.x (now)

- Encrypted vault, partner network cards, affiliate links with Copy.
- Payout schedules, calendar, reminders, requested / received statuses.
- Manual balance entry per network: reaching the threshold makes it Ready to request.
- Password generator, backup and restore, signed updates.

## v1

- Polished visual design.
- CSV export of payout history for accounting.
- Statistics: received per month, per network, per currency.
- More interface languages (contributions welcome, see `src/lib/i18n.ts`).

## v2: free API connectors

- Optional connectors to network APIs to read the balance and payout status
  automatically, so manual entry becomes optional.
- API tokens are stored in the encrypted vault like passwords.
- Connectors are opt-in per network and respect offline mode.

## Later

- Templates of popular partner networks with prefilled hold periods,
  thresholds and payout days, kept up to date from this repository.
- Telegram reminders (optional, opt-in).

Ideas and requests: open an issue on GitHub.
