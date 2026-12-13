import bundled from "../data/recommended.json";
import type { Lang } from "./i18n";

export interface RecommendedItem {
  id: string;
  title: string;
  description: Partial<Record<Lang, string>>;
  url: string;
}

export interface RecommendedData {
  version: number;
  items: RecommendedItem[];
  about: {
    /** Official AffKeep website. Taken from the bundled copy only. */
    officialSite: string;
    /** Catalog of affiliate programs (partner site, with UTM). */
    programsUrl: string;
  };
}

export const REMOTE_URL =
  "https://raw.githubusercontent.com/underprojects/affkeep/main/links/recommended.json";

export const BUNDLED: RecommendedData = bundled as RecommendedData;

function isHttps(s: unknown): s is string {
  if (typeof s !== "string") return false;
  try {
    return new URL(s).protocol === "https:";
  } catch {
    return false;
  }
}

function str(s: unknown, max: number): string | null {
  return typeof s === "string" && s.length > 0 && s.length <= max ? s : null;
}

/**
 * Validates remote JSON strictly. Anything unexpected falls back to the
 * bundled copy, so a broken or hostile file cannot inject arbitrary content.
 */
export function validateRecommended(raw: unknown): RecommendedData | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.items)) return null;
  const items: RecommendedItem[] = [];
  for (const it of r.items.slice(0, 6)) {
    if (!it || typeof it !== "object") continue;
    const i = it as Record<string, unknown>;
    const id = str(i.id, 40);
    const title = str(i.title, 60);
    if (!id || !title || !isHttps(i.url)) continue;
    const description: Partial<Record<Lang, string>> = {};
    const d = (i.description ?? {}) as Record<string, unknown>;
    for (const l of ["en", "ru", "es"] as Lang[]) {
      const v = str(d[l], 160);
      if (v) description[l] = v;
    }
    items.push({ id, title, description, url: i.url as string });
  }
  const about = (r.about ?? {}) as Record<string, unknown>;
  return {
    version: typeof r.version === "number" ? r.version : 1,
    items,
    about: {
      // The official site is never taken from the remote file.
      officialSite: BUNDLED.about.officialSite,
      programsUrl: isHttps(about.programsUrl) ? (about.programsUrl as string) : BUNDLED.about.programsUrl,
    },
  };
}

export async function fetchRecommended(offline: boolean): Promise<RecommendedData> {
  if (offline) return BUNDLED;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(REMOTE_URL, { signal: ctrl.signal, cache: "no-store", credentials: "omit" });
    clearTimeout(timer);
    if (!res.ok) return BUNDLED;
    return validateRecommended(await res.json()) ?? BUNDLED;
  } catch {
    return BUNDLED;
  }
}
