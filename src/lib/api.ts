import { invoke } from "@tauri-apps/api/core";
import type { Settings, VaultData } from "./types";

export interface VaultStatus {
  exists: boolean;
  unlocked: boolean;
  /** Full path of the vault file. */
  path: string;
  /** The vault was moved to a folder that is not available right now. */
  missingDir: boolean;
}

export const api = {
  appInfo: () => invoke<{ version: string; dataDir: string; shortcutAvailable: boolean }>("app_info"),
  createDesktopShortcut: () => invoke<string>("create_desktop_shortcut"),
  status: () => invoke<VaultStatus>("vault_status"),
  create: (password: string) => invoke<string>("vault_create", { password }),
  unlock: (password: string) => invoke<string>("vault_unlock", { password }),
  save: (data: VaultData) => invoke<void>("vault_save", { data: JSON.stringify(data) }),
  lock: () => invoke<void>("vault_lock"),
  changePassword: (oldPassword: string, newPassword: string) =>
    invoke<void>("vault_change_password", { oldPassword, newPassword }),
  exportBackup: (path: string) => invoke<void>("vault_export", { path }),
  importBackup: (path: string, password: string) => invoke<string>("vault_import", { path, password }),
  revealVault: () => invoke<void>("vault_reveal"),
  /** Moves the vault into `dir`, or back to the default folder with null. Returns the new file path. */
  moveVault: (dir: string | null) => invoke<string>("vault_move", { dir }),
  useDefaultVaultDir: () => invoke<void>("vault_use_default"),
  readImportFile: (path: string) => invoke<string>("read_import_file", { path }),
  saveCsvFile: (path: string, content: string) => invoke<void>("save_csv_file", { path, content }),
  getSettings: () => invoke<Settings>("settings_get"),
  setSettings: (settings: Settings) => invoke<Settings>("settings_set", { settings }),
  /** Returns seconds until the clipboard is cleared (0 = not cleared). */
  copy: (text: string, clear: boolean) => invoke<number>("copy_text", { text, clear }),
  updateReminders: (entries: { date: string; count: number }[], lang: string) =>
    invoke<void>("reminders_update", { entries, lang }),
};

/** Parses vault JSON and fills defaults so older files keep working. */
export function parseVault(text: string): VaultData {
  const raw = JSON.parse(text) as Partial<VaultData>;
  return {
    version: 1,
    networks: (raw.networks ?? []).map((n) => ({
      ...NETWORK_DEFAULTS,
      ...n,
    })) as VaultData["networks"],
    payouts: raw.payouts ?? [],
  };
}

const NETWORK_DEFAULTS = {
  links: [],
  notes: "",
  holdDays: null,
  threshold: null,
  balance: null,
  balanceUpdatedAt: null,
  payoutPeriodDays: null,
  currency: "USD",
  payoutMethods: "",
  requiresRequest: true,
  schedule: { kind: "none" },
  archived: false,
  login: "",
  password: "",
  loginUrl: "",
};

export function uid(): string {
  return crypto.randomUUID();
}

/**
 * Normalize what the user typed into a web address.
 * - "" or a bare "https://" means "no address" and returns "".
 * - No scheme: "https://" is added ("example.com/login" -> "https://example.com/login").
 * - Anything that still is not an http(s) URL with a real host returns null.
 */
export function normalizeUrl(input: string): string | null {
  let s = input.trim();
  if (s === "" || /^https?:\/\/?$/i.test(s)) return "";
  if (/^\/\//.test(s)) s = "https:" + s;
  else if (!/^[a-z][a-z0-9+.-]*:/i.test(s) || /^[^/:]+\.[^/:]+:\d/.test(s) || /^localhost:\d/i.test(s)) s = "https://" + s;
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const h = u.hostname;
    if (!h || /\s/.test(input.trim())) return null;
    if (h !== "localhost" && !h.includes(".") && !h.startsWith("[")) return null;
    if (h.startsWith(".") || h.endsWith(".")) return null;
    return s;
  } catch {
    return null;
  }
}

export function isHttpUrl(s: string): boolean {
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}
