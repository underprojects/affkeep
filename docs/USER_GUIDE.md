# AffKeep user guide

## Getting started

1. **Create your vault.** On first launch choose a master password (at least
   8 characters; a long passphrase is best). It encrypts all your data on this
   computer. It cannot be recovered, so store it safely and make a backup
   (Settings → Backup).
2. **Add a partner network.** Click **+ Add network** and fill in what you
   know. Only the name is required.
3. **Check the Today screen** whenever you open the app, or just wait for the
   daily reminder.

## What a network card holds

| Field | What it is for |
| --- | --- |
| Login page URL | Opens the network's login page in your browser. |
| Login, Password | Stored encrypted. Copy buttons; copied passwords are wiped from the clipboard after 30 seconds. Use **Generate** for a strong password. |
| My affiliate links | Your own links with a label and a note (where you use them) and a **Copy** button. |
| Payout must be requested manually | On for networks that keep money on your balance until you ask for it. Off for networks that pay automatically. |
| Reminder schedule | The days you can (or want to) request a payout: monthly on chosen days (e.g. `1, 15`; `31` = last day of the month), weekly, every N days, or none. |
| Start reminders from | Payout days before this date are ignored. |
| Hold (days) | For your reference: how long the network holds new earnings. |
| Payout threshold | Minimum amount the network pays out. |
| Current balance | Enter it by hand when you check the network. Drives the **Accruing** / **Ready to request** status. |
| Pays within (days after request) | How long the network usually takes to pay after a request. Drives the **Overdue** status. Leave empty if you do not want to track it. New networks start with 14 days; check the network's terms and adjust. |

## Payout statuses

Every payout day of every network gets one status. Colours are the same
everywhere: the Today screen, the calendar and the network card.

| Status | Colour | Meaning | What to do |
| --- | --- | --- | --- |
| **Upcoming** | gray | The payout day is in the future. | Nothing yet. |
| **Accruing** | gray | The payout day has come, but the balance you entered is below the threshold. | Nothing. Update the balance when you check the network. |
| **Ready to request** | amber | The payout day has come and the threshold is reached (or you have not entered a balance). Also shown as soon as the balance you enter reaches the threshold, even between payout days. | Log in to the network, request the payout, then click **Requested**. |
| **Requested** | blue | You requested the payout (or the network pays automatically) and the payout period has not passed yet. The card shows the date the money is expected by. | Wait. When the money arrives, click **Received** and enter the amount. |
| **Received** | green | The money arrived. | Nothing. It counts in "Received this month". |
| **Overdue** | red | The payout period after your request has passed and you have not marked the payout as received. | Check the network and your wallet. If the money is not there, contact your manager at the network. |

Two more gray states appear in history and the calendar:

- **Skipped**: you clicked **Skip** on a payout day (for example, you decided
  to let the balance grow).
- **Missed**: an older payout day you never acted on. When several payout days
  pass without action, only the latest one is shown as Ready to request,
  because the balance carries over and one request covers it.

### How the logic works

```
payout day in the future ............................ Upcoming
payout day came
  ├─ balance entered and below threshold ............ Accruing
  └─ otherwise ...................................... Ready to request
you click Requested
  ├─ today ≤ request date + payout period ........... Requested
  └─ today > request date + payout period ........... Overdue
you click Received .................................. Received
```

For networks that pay automatically there is nothing to request: on the
payout day the status goes straight to **Requested**, and to **Overdue** if
the money does not arrive within the payout period.

When you click **Requested**, the current balance you entered is used as the
payout amount and the balance is reset to 0. You can change the amount later
by clicking the payout in the network's history.

**Undo** removes the status you set and returns the payout day to its
automatic status.

## Reminders

Once a day (after the hour set in Settings, 10:00 by default) AffKeep shows a
desktop notification when something needs attention: payouts that are Ready to
request and payouts that became Overdue. Reminders keep working while the app
is in the system tray and the vault is locked; for that only dates and counts
are stored unencrypted, never network names, links or amounts. You can turn
this off in Settings.

## Security tips

- The vault locks after 5 minutes of inactivity and when you close the window
  to the tray. Change this in Settings.
- Make an encrypted backup (Settings → Backup) and keep it on another disk or
  in the cloud. Restoring needs the master password of the backup.
- Offline mode disables all network requests (update checks and the
  Recommended tools refresh).

See [SECURITY.md](../SECURITY.md) for how encryption works.
