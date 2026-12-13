import { useState } from "react";
import { ask, open, save } from "@tauri-apps/plugin-dialog";
import { api } from "../lib/api";
import { LANGUAGES, useI18n } from "../lib/i18n";
import { useStore } from "../lib/store";
import type { Settings } from "../lib/types";
import { checkForUpdate, type FoundUpdate } from "../lib/updates";
import { Field } from "./ui";

export function SettingsPage(props: { dataDir: string; onUpdateFound: (u: FoundUpdate) => void; onVaultReplaced: (json: string) => void }) {
  const { t } = useI18n();
  const store = useStore();
  const s = store.settings;
  const set = (patch: Partial<Settings>) => void store.saveSettings({ ...s, ...patch });

  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [updMsg, setUpdMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [restorePw, setRestorePw] = useState("");

  const changePw = async () => {
    setPwMsg(null);
    if ([...newPw].length < 8) return setPwMsg(t("pwTooShort"));
    try {
      await api.changePassword(oldPw, newPw);
      setOldPw("");
      setNewPw("");
      setPwMsg(t("passwordChanged"));
    } catch {
      setPwMsg(t("wrongPassword"));
    }
  };

  const doExport = async () => {
    const date = new Date().toISOString().slice(0, 10);
    const path = await save({ defaultPath: `affkeep-backup-${date}.akv`, filters: [{ name: "AffKeep", extensions: ["akv"] }] });
    if (!path) return;
    try {
      await api.exportBackup(path);
      store.toast(t("backupDone"));
    } catch (e) {
      store.toast(String(e));
    }
  };

  const doImport = async () => {
    if (!restorePw) return store.toast(t("backupPassword"));
    const path = await open({ multiple: false, filters: [{ name: "AffKeep", extensions: ["akv", "bak"] }] });
    if (!path || typeof path !== "string") return;
    if (!(await ask(t("restoreConfirm"), { kind: "warning" }))) return;
    try {
      props.onVaultReplaced(await api.importBackup(path, restorePw));
      setRestorePw("");
    } catch {
      store.toast(t("wrongPassword"));
    }
  };

  const checkNow = async () => {
    if (s.offlineMode) return setUpdMsg(t("offlineBlocked"));
    setChecking(true);
    setUpdMsg(null);
    try {
      const u = await checkForUpdate();
      if (u) props.onUpdateFound(u);
      else setUpdMsg(t("upToDate"));
    } catch (e) {
      setUpdMsg(t("updateError", { e: String(e) }));
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="page narrow">
      <h1>{t("navSettings")}</h1>

      <section className="card">
        <Field label={t("language")}>
          <select value={s.language ?? "en"} onChange={(e) => set({ language: e.target.value as Settings["language"] })}>
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
        </Field>
      </section>

      <section className="card">
        <h2>{t("security")}</h2>
        <div className="form-grid">
          <Field label={t("autoLock")}>
            <input type="number" min={0} max={240} value={s.autoLockMinutes} onChange={(e) => set({ autoLockMinutes: Math.max(0, Number(e.target.value) || 0) })} />
          </Field>
          <Field label={t("clipboardClear")}>
            <input type="number" min={5} max={600} value={s.clipboardClearSeconds} onChange={(e) => set({ clipboardClearSeconds: Number(e.target.value) || 30 })} />
          </Field>
        </div>
        <h3>{t("changePassword")}</h3>
        <div className="form-grid">
          <Field label={t("currentPassword")}>
            <input type="password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} />
          </Field>
          <Field label={t("newPassword")}>
            <input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
          </Field>
        </div>
        <div className="row">
          <button className="btn" onClick={changePw} disabled={!oldPw || !newPw}>
            {t("changePassword")}
          </button>
          {pwMsg && <span className="muted">{pwMsg}</span>}
        </div>
      </section>

      <section className="card">
        <h2>{t("backup")}</h2>
        <p className="muted small">{t("backupHint")}</p>
        <div className="row">
          <button className="btn" onClick={doExport}>
            {t("exportBackup")}
          </button>
          <button className="btn" onClick={store.openImport}>
            ⬆ {t("importNav")}
          </button>
        </div>
        <div className="row">
          <input type="password" placeholder={t("backupPassword")} value={restorePw} onChange={(e) => setRestorePw(e.target.value)} />
          <button className="btn" onClick={doImport}>
            {t("importBackup")}
          </button>
        </div>
      </section>

      <section className="card">
        <h2>{t("reminders")}</h2>
        <label className="check">
          <input type="checkbox" checked={s.notifications} onChange={(e) => set({ notifications: e.target.checked })} /> {t("notifications")}
        </label>
        <Field label={t("notifyHour")}>
          <input type="number" min={0} max={23} value={s.notifyHour} onChange={(e) => set({ notifyHour: Math.min(23, Math.max(0, Number(e.target.value) || 0)) })} />
        </Field>
        <label className="check">
          <input type="checkbox" checked={s.backgroundReminders} onChange={(e) => set({ backgroundReminders: e.target.checked })} />
          <span>
            {t("backgroundReminders")}
            <br />
            <span className="muted small">{t("backgroundRemindersHint")}</span>
          </span>
        </label>
        <label className="check">
          <input type="checkbox" checked={s.minimizeToTray} onChange={(e) => set({ minimizeToTray: e.target.checked })} /> {t("minimizeToTray")}
        </label>
        <label className="check">
          <input type="checkbox" checked={s.launchAtLogin} onChange={(e) => set({ launchAtLogin: e.target.checked })} /> {t("launchAtLogin")}
        </label>
      </section>

      <section className="card">
        <h2>{t("network")}</h2>
        <label className="check">
          <input type="checkbox" checked={s.offlineMode} onChange={(e) => set({ offlineMode: e.target.checked })} />
          <span>
            {t("offlineMode")}
            <br />
            <span className="muted small">{t("offlineModeHint")}</span>
          </span>
        </label>
        <Field label={t("updateMode")}>
          <select value={s.updateMode} onChange={(e) => set({ updateMode: e.target.value as Settings["updateMode"] })} disabled={s.offlineMode}>
            <option value="auto">{t("updAuto")}</option>
            <option value="manual">{t("updManual")}</option>
          </select>
        </Field>
        <div className="row">
          <button className="btn" onClick={checkNow} disabled={checking}>
            {t("checkUpdates")}
          </button>
          {updMsg && <span className="muted">{updMsg}</span>}
        </div>
      </section>

      <p className="muted small">
        {t("dataFolder")}: <code>{props.dataDir}</code>
      </p>
    </div>
  );
}
