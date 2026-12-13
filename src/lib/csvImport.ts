import { normalizeUrl, uid } from "./api";
import { todayISO } from "./schedule";
import type { Network, VaultData } from "./types";

// ------------------------------------------------------------------ parsing

/** Detects the delimiter (comma, semicolon or tab) from the header line. */
export function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const counts = [",", ";", "\t"].map((d) => [d, firstLine.split(d).length - 1] as const);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : ",";
}

/** RFC 4180 style CSV parser: quoted fields, "" escapes, newlines in quotes. */
export function parseCsv(input: string, delimiter = detectDelimiter(input)): string[][] {
  const text = input.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

// ------------------------------------------------------------------ mapping

export const IMPORT_FIELDS = [
  "name",
  "loginUrl",
  "login",
  "password",
  "affiliateLink",
  "linkLabel",
  "payoutDays",
  "requiresRequest",
  "threshold",
  "balance",
  "currency",
  "payoutPeriodDays",
  "holdDays",
  "payoutMethods",
  "notes",
] as const;

export type ImportField = (typeof IMPORT_FIELDS)[number];
/** Column index → field, or null to ignore the column. */
export type Mapping = (ImportField | null)[];

const SYNONYMS: Record<ImportField, string[]> = {
  name: ["name", "network", "partner", "program", "affiliate program", "название", "партнерка", "партнёрка", "сеть", "программа"],
  loginUrl: ["login url", "login page", "url", "site", "website", "link to login", "сайт", "ссылка на вход", "страница входа", "адрес"],
  login: ["login", "username", "user", "email", "e-mail", "логин", "почта", "пользователь"],
  password: ["password", "pass", "pwd", "пароль"],
  affiliateLink: ["affiliate link", "ref link", "referral link", "my link", "partner link", "tracking link", "реф ссылка", "реферальная ссылка", "партнерская ссылка", "партнёрская ссылка", "моя ссылка"],
  linkLabel: ["link label", "link name", "offer", "оффер", "название ссылки"],
  payoutDays: ["payout days", "payout day", "pay days", "days", "дни выплат", "день выплаты", "дата выплаты", "числа"],
  requiresRequest: ["manual request", "requires request", "request", "manual", "запрос", "ручной запрос", "вручную"],
  threshold: ["threshold", "minimum", "min payout", "minimum payout", "минималка", "минимум", "минимальная выплата", "порог"],
  balance: ["balance", "current balance", "баланс", "текущий баланс"],
  currency: ["currency", "валюта"],
  payoutPeriodDays: ["payout period", "pays within", "net", "net days", "срок выплаты", "срок"],
  holdDays: ["hold", "hold days", "холд"],
  payoutMethods: ["payout methods", "payout method", "methods", "method", "wallet", "способы выплат", "способ выплаты", "кошелек", "кошелёк"],
  notes: ["notes", "note", "comment", "comments", "заметки", "заметка", "комментарий", "примечание"],
};

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[_\-./()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Guesses the field of every column from the header row. */
export function guessMapping(header: string[]): Mapping {
  const used = new Set<ImportField>();
  const result: Mapping = header.map(() => null);
  // Exact matches first, then "contains" matches, so "login url" wins over "login".
  for (const exact of [true, false]) {
    header.forEach((h, i) => {
      if (result[i]) return;
      const n = norm(h);
      if (!n) return;
      for (const f of IMPORT_FIELDS) {
        if (used.has(f)) continue;
        const hit = SYNONYMS[f].some((s) => (exact ? n === s : n.includes(s)));
        if (hit) {
          result[i] = f;
          used.add(f);
          return;
        }
      }
    });
  }
  return result;
}

// --------------------------------------------------------------- converting

export interface RowResult {
  line: number; // 1-based line in the file, header = 1
  network: Network | null;
  errors: string[];
}

function num(s: string): number | null | "bad" {
  const t = s.replace(/\s/g, "").replace(/[$€₽£]/g, "").replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : "bad";
}

function yesNo(s: string): boolean | null {
  const t = norm(s);
  if (!t) return null;
  if (["yes", "y", "true", "1", "manual", "да", "вручную", "ручной"].includes(t)) return true;
  if (["no", "n", "false", "0", "auto", "automatic", "нет", "авто", "автоматически"].includes(t)) return false;
  return null;
}

export function rowToNetwork(row: string[], mapping: Mapping, line: number): RowResult {
  const v: Partial<Record<ImportField, string>> = {};
  mapping.forEach((f, i) => {
    if (f) v[f] = (row[i] ?? "").trim();
  });
  const errors: string[] = [];
  const name = v.name ?? "";
  if (!name) errors.push("name is empty");
  const urlField = (k: "loginUrl" | "affiliateLink") => {
    const u = normalizeUrl(v[k] ?? "");
    if (u === null) {
      errors.push(`${k === "loginUrl" ? "login URL" : "affiliate link"} is not a web address`);
      return "";
    }
    return u;
  };
  const loginUrl = urlField("loginUrl");
  const link = urlField("affiliateLink");
  const numField = (k: "threshold" | "balance" | "payoutPeriodDays" | "holdDays") => {
    const r = num(v[k] ?? "");
    if (r === "bad") {
      errors.push(`${k} is not a number`);
      return null;
    }
    return r;
  };
  const threshold = numField("threshold");
  const balance = numField("balance");
  const period = numField("payoutPeriodDays");
  const hold = numField("holdDays");
  let schedule: Network["schedule"] = { kind: "monthly", days: [1] };
  if (v.payoutDays !== undefined && v.payoutDays !== "") {
    const days = v.payoutDays
      .split(/[,;\s/]+/)
      .map((x) => parseInt(x, 10))
      .filter((x) => x >= 1 && x <= 31);
    if (days.length) schedule = { kind: "monthly", days };
    else errors.push("payout days must be numbers 1–31, e.g. 1, 15");
  }
  const req = yesNo(v.requiresRequest ?? "");
  if (errors.length) return { line, network: null, errors };
  const today = todayISO();
  return {
    line,
    errors,
    network: {
      id: uid(),
      name,
      loginUrl,
      login: v.login ?? "",
      password: v.password ?? "",
      links: link ? [{ id: uid(), label: v.linkLabel ?? "", url: link, note: "" }] : [],
      notes: v.notes ?? "",
      holdDays: hold,
      threshold,
      balance,
      balanceUpdatedAt: balance != null ? today : null,
      payoutPeriodDays: period ?? 14,
      currency: (v.currency || "USD").toUpperCase().slice(0, 5),
      payoutMethods: v.payoutMethods ?? "",
      requiresRequest: req ?? true,
      schedule,
      startDate: today,
      archived: false,
      createdAt: today,
    },
  };
}

// ----------------------------------------------------------------- planning

export type DuplicateMode = "skip" | "update";

export interface ImportPlan {
  rows: RowResult[];
  toAdd: Network[];
  /** existing id → merged network */
  toUpdate: Network[];
  skipped: string[];
  errors: RowResult[];
}

/** Fills empty fields of `existing` from `incoming`; adds new links. */
export function mergeNetwork(existing: Network, incoming: Network): Network {
  const pick = <T,>(a: T, b: T, empty: (x: T) => boolean) => (empty(b) ? a : b);
  const s = (x: string) => !x;
  const n = (x: number | null) => x == null;
  const links = [...existing.links];
  for (const l of incoming.links) if (!links.some((x) => x.url === l.url)) links.push(l);
  return {
    ...existing,
    loginUrl: pick(existing.loginUrl, incoming.loginUrl, s),
    login: pick(existing.login, incoming.login, s),
    password: pick(existing.password, incoming.password, s),
    notes: pick(existing.notes, incoming.notes, s),
    payoutMethods: pick(existing.payoutMethods, incoming.payoutMethods, s),
    threshold: pick(existing.threshold, incoming.threshold, n),
    balance: pick(existing.balance, incoming.balance, n),
    balanceUpdatedAt: incoming.balance != null ? incoming.balanceUpdatedAt : existing.balanceUpdatedAt,
    holdDays: pick(existing.holdDays, incoming.holdDays, n),
    links,
  };
}

export function planImport(rows: string[][], mapping: Mapping, data: VaultData, mode: DuplicateMode): ImportPlan {
  const results = rows.slice(1).map((r, i) => rowToNetwork(r, mapping, i + 2));
  const byName = new Map(data.networks.map((n) => [n.name.trim().toLowerCase(), n]));
  const plan: ImportPlan = { rows: results, toAdd: [], toUpdate: [], skipped: [], errors: [] };
  const seen = new Set<string>();
  for (const r of results) {
    if (!r.network) {
      plan.errors.push(r);
      continue;
    }
    const key = r.network.name.toLowerCase();
    if (seen.has(key)) {
      plan.skipped.push(r.network.name);
      continue;
    }
    seen.add(key);
    const existing = byName.get(key);
    if (!existing) plan.toAdd.push(r.network);
    else if (mode === "update") plan.toUpdate.push(mergeNetwork(existing, r.network));
    else plan.skipped.push(r.network.name);
  }
  return plan;
}

export function applyPlan(data: VaultData, plan: ImportPlan): VaultData {
  const updates = new Map(plan.toUpdate.map((n) => [n.id, n]));
  return {
    ...data,
    networks: [...data.networks.map((n) => updates.get(n.id) ?? n), ...plan.toAdd],
  };
}

export const TEMPLATE_CSV = [
  "Name,Login URL,Login,Password,Affiliate link,Link label,Payout days,Manual request,Threshold,Balance,Currency,Payout period,Hold days,Payout methods,Notes",
  'Example Network,https://example.com/login,me@example.com,,https://example.com/?ref=123,Main offer,"1, 15",yes,50,0,USD,14,7,USDT TRC20,Manager: @example',
  "Auto Pay Network,https://auto.example/login,me@example.com,,,,5,no,100,,EUR,7,,Wire,Pays automatically",
].join("\n");
