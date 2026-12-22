// Download history for AffKeep installers. GitHub only shows running totals,
// so a daily workflow saves them to downloads.csv on the `download-stats`
// branch. Only public release counters are read; the app itself sends nothing.
//
//   node scripts/download-stats.mjs collect <downloads.csv>
//   node scripts/download-stats.mjs report  <downloads.csv> [days]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const REPO = process.env.GITHUB_REPOSITORY || "underprojects/affkeep";

// Installers are what people download. `mac_updates` (.app.tar.gz) is fetched
// only by the in-app updater; on Windows and Linux the updater fetches the
// installer itself, so those two columns include automatic updates.
export const INSTALLERS = ["windows", "mac", "linux"];
export const COLUMNS = [...INSTALLERS, "mac_updates", "update_checks"];
const HEADER = ["date", "version", ...COLUMNS].join(",");

export function assetColumn(name) {
  if (name.endsWith(".sig")) return null;
  if (name === "latest.json") return "update_checks";
  if (/\.(exe|msi)$/.test(name)) return "windows";
  if (name.endsWith(".dmg")) return "mac";
  if (name.endsWith(".app.tar.gz")) return "mac_updates";
  if (/\.(AppImage|deb|rpm)$/.test(name)) return "linux";
  return null;
}

export function snapshot(releases, date) {
  return releases
    .filter((r) => !r.draft)
    .map((r) => {
      const row = { date, version: r.tag_name };
      for (const c of COLUMNS) row[c] = 0;
      for (const a of r.assets) {
        const c = assetColumn(a.name);
        if (c) row[c] += a.download_count;
      }
      return row;
    });
}

export function parseCsv(text) {
  const [header, ...lines] = text.trim().split(/\r?\n/);
  if (header !== HEADER) throw new Error(`Unexpected CSV header: ${header}`);
  return lines.map((line) => {
    const [date, version, ...counts] = line.split(",");
    const row = { date, version };
    COLUMNS.forEach((c, i) => (row[c] = Number(counts[i])));
    return row;
  });
}

export function toCsv(rows) {
  return [HEADER, ...rows.map((r) => [r.date, r.version, ...COLUMNS.map((c) => r[c])].join(","))].join("\n") + "\n";
}

// Running the collector twice in one day replaces that day's rows.
export function mergeDay(rows, today) {
  if (!today.length) return rows;
  return [...rows.filter((r) => r.date !== today[0].date), ...today];
}

const daysBefore = (date, days) => new Date(Date.parse(date) - days * 86400000).toISOString().slice(0, 10);

// New downloads between two saved days, per version. A version missing from
// the earlier day was released in between, so all its downloads are new.
function difference(rows, from, to) {
  const earlier = new Map(rows.filter((r) => r.date === from).map((r) => [r.version, r]));
  return rows
    .filter((r) => r.date === to)
    .map((r) => {
      const out = { version: r.version };
      for (const c of COLUMNS) out[c] = Math.max(0, r[c] - (earlier.get(r.version)?.[c] ?? 0));
      return out;
    });
}

const sum = (rows) => Object.fromEntries(COLUMNS.map((c) => [c, rows.reduce((n, r) => n + r[c], 0)]));
const installs = (r) => INSTALLERS.reduce((n, c) => n + r[c], 0);

export function report(rows, days = 7) {
  const dates = [...new Set(rows.map((r) => r.date))].sort();
  if (!dates.length) return null;
  const to = dates.at(-1);
  const target = daysBefore(to, days);
  const from = dates.filter((d) => d <= target).at(-1) ?? dates[0];
  const byVersion = difference(rows, from, to);
  const total = sum(rows.filter((r) => r.date === to));
  const added = sum(byVersion);
  const period = dates.filter((d) => d >= from);
  return {
    from,
    to,
    fullPeriod: from <= target,
    newInstallers: installs(added),
    new: added,
    newByVersion: byVersion.filter((r) => COLUMNS.some((c) => r[c] > 0)),
    newInstallersByDay: period.slice(1).map((d, i) => ({
      from: period[i],
      to: d,
      installers: installs(sum(difference(rows, period[i], d))),
    })),
    totalInstallers: installs(total),
    total,
  };
}

async function fetchReleases() {
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "affkeep-download-stats" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const all = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`GitHub API answered ${res.status}`);
    const batch = await res.json();
    all.push(...batch);
    if (batch.length < 100) return all;
  }
}

async function main([command, file, days]) {
  if (!file || !["collect", "report"].includes(command)) {
    throw new Error("Usage: download-stats.mjs collect|report <downloads.csv> [days]");
  }
  const rows = existsSync(file) ? parseCsv(readFileSync(file, "utf8")) : [];
  if (command === "collect") {
    const today = snapshot(await fetchReleases(), new Date().toISOString().slice(0, 10));
    if (!today.length) throw new Error("No published releases found");
    writeFileSync(file, toCsv(mergeDay(rows, today)));
    console.log(toCsv(today));
  } else {
    console.log(JSON.stringify(report(rows, days ? Number(days) : 7), null, 2));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2));
}
