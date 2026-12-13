import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";

export interface FoundUpdate {
  version: string;
  notes: string;
  update: Update;
}

/** Returns an available update, or null. Never called in offline mode. */
export async function checkForUpdate(): Promise<FoundUpdate | null> {
  const update = await check({ timeout: 15000 });
  if (!update) return null;
  return { version: update.version, notes: update.body ?? "", update };
}

export async function installAndRestart(u: FoundUpdate, onProgress: (pct: string) => void): Promise<void> {
  let total = 0;
  let done = 0;
  await u.update.downloadAndInstall((ev) => {
    if (ev.event === "Started") total = ev.data.contentLength ?? 0;
    if (ev.event === "Progress") {
      done += ev.data.chunkLength;
      onProgress(total ? `${Math.round((done / total) * 100)}%` : `${Math.round(done / 1024)} KB`);
    }
  });
  await relaunch();
}
