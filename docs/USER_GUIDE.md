# AffKeep user guide

Also available in: [Русский](USER_GUIDE.ru.md) · [Español](USER_GUIDE.es.md)

## Installing

Download the installer for your system from
[Releases](https://github.com/underprojects/affkeep/releases/latest).

- **Windows:** `AffKeep_x.y.z_x64-setup.exe`. The installer asks whether to
  install for you only or for all users, lets you choose the folder, and
  offers a desktop shortcut on the last page. Windows SmartScreen may warn
  about an unknown publisher: click **More info → Run anyway**.
- **macOS:** `aarch64.dmg` for Apple Silicon (M1 and newer), `x64.dmg` for
  Intel. The first time, right-click the app and choose **Open**.
- **Linux:** `.deb` (Ubuntu, Debian, Mint), `.rpm` (Fedora, openSUSE) or the
  portable `.AppImage`. For the AppImage, use **Settings → Reminders →
  Desktop shortcut → Create** to add AffKeep to the app menu and the desktop.


## Getting started

1. **Create your vault.** On first launch choose a master password (at least
   8 characters; a long passphrase is best). It encrypts all your data on this
   computer. It cannot be recovered, so store it safely and make a backup
   (Settings → Backup).
2. **Add a partner network.** Click **+ Add network** and fill in what you
   know. Only the name is required.
3. **Check the Money in transit screen** whenever you open the app, or just wait for the
   daily reminder.

## Importing from a spreadsheet

If you keep your networks in Google Sheets or Excel, import them instead of
typing them in:

1. Save the sheet as CSV. Google Sheets: **File → Download → Comma-separated
   values**. Excel: **File → Save As → CSV UTF-8**. Commas and semicolons both
   work.
2. In AffKeep: **Networks → Import from CSV** (also on the main screen while
   you have no networks) → **Choose CSV file**.
3. Check **Match columns**. AffKeep guesses each column from its header
   (English and Russian names such as `Name`, `Login`, `Threshold`,
   `Партнёрка`, `Минималка`). Fix any column with the dropdown or set it to
   *ignore*. Only the network name is required.
4. Choose what to do with networks that already exist (same name): **skip**
   them, or **fill in their empty fields and add new links** (existing values
   are never overwritten).
5. Check the summary (new, update, skip, errors). Rows with errors are listed
   with their line number and are not imported. Click **Import**.
6. **Delete the CSV file** afterwards and empty the trash: it is not encrypted
   and may contain passwords.

Not sure about the format? Click **Download template** in the import window,
or use [import-template.csv](import-template.csv). Columns: Name, Login URL,
Login, Password, Affiliate link, Link label, Payout days (e.g. `1, 15`),
Manual request (`yes`/`no`), Threshold, Balance, Currency, Payout period,
Hold days, Payout methods, Notes. Imported networks get a monthly schedule on
the given days (1st of the month if empty) and start reminders from today.

## What a network card holds

| Field | What it is for |
| --- | --- |
| Login page URL | `https://` is already filled in: paste or type the rest. If you type an address without `https://`, AffKeep adds it. Opens the network's login page in your browser. |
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
everywhere: the main screen, the calendar and the network card.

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

## Calendar

Each day shows how many payouts it has and a coloured bar split by status
(red overdue, amber ready, blue requested, green received, gray the rest), so
even 30 networks paying on the 15th stay readable. Click a day to open its
list on the right, grouped by status. Tick the payouts you have requested (or
**Select all**) and click **Mark selected as requested** to update them in one
go.

## Reminders

Once a day (after the hour set in Settings, 10:00 by default) AffKeep shows a
desktop notification when something needs attention: payouts that are Ready to
request and payouts that became Overdue. Reminders keep working while the app
is in the system tray and the vault is locked; for that only dates and counts
are stored unencrypted, never network names, links or amounts. You can turn
this off in Settings.

## Where your data is stored

Everything you enter (networks, logins, passwords, links, payouts) is kept in
one encrypted file, `vault.akv`, created when you set your master password.
Next to it is `vault.akv.bak`, the previous version, kept automatically.

| System | Default folder |
| --- | --- |
| Windows | `C:\Users\<you>\AppData\Roaming\org.onlinemm.affkeep` |
| macOS | `~/Library/Application Support/org.onlinemm.affkeep` |
| Linux | `~/.local/share/org.onlinemm.affkeep` |

**Settings → Vault file → Show in folder** opens that folder with the file
selected. **Move the vault** puts the file in a folder you choose (for
example an external or encrypted disk) and AffKeep opens it from there from
then on; **Move back to default** returns it. If the chosen folder is not
available when AffKeep starts (the disk is unplugged), the lock screen says
so and offers to try again.

Do not open the same vault file on two computers at the same time: the last
one to save wins. Settings and reminder dates are stored separately, in the
default folder, and are not secret.

Uninstalling AffKeep keeps your vault, unless you tick **Delete the
application data** in the Windows uninstaller. Make a backup first anyway.

## Security tips

- The vault locks after 5 minutes of inactivity and when you close the window
  to the tray. Change this in Settings.
- Make an encrypted backup (Settings → Backup → Export) and keep it on
  another disk or in the cloud. Restoring needs the master password of the backup.
- Offline mode disables all network requests (update checks and the
  Recommended tools refresh).

See [SECURITY.md](../SECURITY.md) for how encryption works.
