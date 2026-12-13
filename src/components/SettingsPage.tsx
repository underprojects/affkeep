import { useEffect, useState } from "react";
import { ask, open, save } from "@tauri-apps/plugin-dialog";
import { api } from "../lib/api";
import { LANGUAGES, useI18n } from "../lib/i18n";
import { useStore } from "../lib/store";
import type { Settings } from "../lib/types";
import { checkForUpdate, type FoundUpdate } from "../lib/updates";
import type React from "react";
import { PageHead } from "./PageHead";

export function SettingsPage(props: { dataDir: string; shortcutAvailable: boolean; onUpdateFound: (u: FoundUpdate) => void; onVaultReplaced: (json: string) => void }) {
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
  const [vaultPath, setVaultPath] = useState("");
  const [vaultMsg, setVaultMsg] = useState<string | null>(null);
  const [shortcutMsg, setShortcutMsg] = useState<string | null>(null);
  useEffect(() => {
    void api.status().then((st) => setVaultPath(st.path));
  }, []);

  const moveVault = async (toDefault: boolean) => {
    setVaultMsg(null);
    let dir: string | null = null;
    if (!toDefault) {
      const picked = await open({ directory: true, multiple: false, title: t("moveVault") });
      if (!picked || typeof picked !== "string") return;
      dir = picked;
    }
    try {
      const p = await api.moveVault(dir);
      setVaultPath(p);
      await store.reloadSettings();
      setVaultMsg(t("vaultMoved"));
    } catch (e) {
      setVaultMsg(String(e));
    }
  };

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

  const theme = (s.theme ?? "dark") as "dark" | "light" | "system";

  return (
    <div className="page">
      <PageHead title={t("navSettings")} subtitle={t("settingsSubtitle")} noAdd />
      <div className="settings-grid">
        <section className="card">
          <h2>{t("appearance")}</h2>
          <Row title={t("theme")} hint={t("themeHint")}>
            <div className="seg-group" role="radiogroup" aria-label={t("theme")}>
              {(["dark", "light", "system"] as const).map((v) => (
                <button key={v} type="button" role="radio" aria-checked={theme === v} className={theme === v ? "on" : ""} onClick={() => set({ theme: v })}>
                  {t(v === "dark" ? "themeDark" : v === "light" ? "themeLight" : "themeSystem")}
                </button>
              ))}
            </div>
          </Row>
          <Row title={t("language")} hint={t("languageHint")}>
            <select value={s.language ?? "en"} onChange={(e) => set({ language: e.target.value as Settings["language"] })}>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          </Row>
          <Row title={t("showRecommended")} hint={t("showRecommendedHint")}>
            <Switch checked={s.showRecommended !== false} onChange={(v) => set({ showRecommended: v })} label={t("showRecommended")} />
          </Row>
        </section>

        <section className="card">
          <h2>{t("security")}</h2>
          <Row title={t("autoLock")} hint={t("autoLockHint")}>
            <input type="number" min={0} max={240} value={s.autoLockMinutes} onChange={(e) => set({ autoLockMinutes: Math.max(0, Number(e.target.value) || 0) })} />
          </Row>
          <Row title={t("clipboardClear")} hint={t("clipboardHint")}>
            <input type="number" min={5} max={600} value={s.clipboardClearSeconds} onChange={(e) => set({ clipboardClearSeconds: Number(e.target.value) || 30 })} />
          </Row>
          <div className="srow">
            <div>
              <div className="srow-title">{t("changePassword")}</div>
              {pwMsg && <div className="srow-hint">{pwMsg}</div>}
            </div>
            <div className="form-grid" style={{ width: "100%" }}>
              <input type="password" placeholder={t("currentPassword")} aria-label={t("currentPassword")} value={oldPw} onChange={(e) => setOldPw(e.target.value)} />
              <input type="password" placeholder={t("newPassword")} aria-label={t("newPassword")} value={newPw} onChange={(e) => setNewPw(e.target.value)} />
            </div>
            <button className="btn" onClick={changePw} disabled={!oldPw || !newPw}>
              {t("changePassword")}
            </button>
          </div>
        </section>

        <section className="card">
          <h2>{t("reminders")}</h2>
          <Row title={t("notifications")} hint={t("notificationsHint")}>
            <Switch checked={s.notifications} onChange={(v) => set({ notifications: v })} label={t("notifications")} />
          </Row>
          <Row title={t("notifyHour")} hint={t("notifyHourHint")}>
            <input type="number" min={0} max={23} value={s.notifyHour} onChange={(e) => set({ notifyHour: Math.min(23, Math.max(0, Number(e.target.value) || 0)) })} />
          </Row>
          <Row title={t("backgroundReminders")} hint={t("backgroundRemindersHint")}>
            <Switch checked={s.backgroundReminders} onChange={(v) => set({ backgroundReminders: v })} label={t("backgroundReminders")} />
          </Row>
          <Row title={t("minimizeToTray")} hint={t("trayHint")}>
            <Switch checked={s.minimizeToTray} onChange={(v) => set({ minimizeToTray: v })} label={t("minimizeToTray")} />
          </Row>
          <Row title={t("launchAtLogin")} hint={t("loginHint")}>
            <Switch checked={s.launchAtLogin} onChange={(v) => set({ launchAtLogin: v })} label={t("launchAtLogin")} />
          </Row>
          {props.shortcutAvailable && (
            <Row title={t("desktopShortcut")} hint={shortcutMsg ?? t("desktopShortcutHint")}>
              <button
                className="btn"
                onClick={() =>
                  void api
                    .createDesktopShortcut()
                    .then(() => setShortcutMsg(t("shortcutCreated")))
                    .catch((e) => setShortcutMsg(String(e)))
                }
              >
                {t("createShortcut")}
              </button>
            </Row>
          )}
        </section>

        <section className="card">
          <h2>{t("network")}</h2>
          <Row title={t("offlineMode")} hint={t("offlineModeHint")}>
            <Switch checked={s.offlineMode} onChange={(v) => set({ offlineMode: v })} label={t("offlineMode")} />
          </Row>
          <Row title={t("updateMode")} hint={t("updateModeHint")}>
            <select value={s.updateMode} onChange={(e) => set({ updateMode: e.target.value as Settings["updateMode"] })} disabled={s.offlineMode}>
              <option value="auto">{t("updAuto")}</option>
              <option value="manual">{t("updManual")}</option>
            </select>
          </Row>
          <Row title={t("checkUpdates")} hint={updMsg ?? undefined}>
            <button className="btn" onClick={checkNow} disabled={checking}>
              {t("checkUpdates")}
            </button>
          </Row>
        </section>

        <section className="card">
          <h2>{t("vaultFile")}</h2>
          <div className="srow">
            <div>
              <div className="srow-title">{t("vaultLocation")}</div>
              <div className="srow-hint">
                <code className="path">{vaultPath}</code>
              </div>
            </div>
            <button className="btn" onClick={() => void api.revealVault().catch((e) => setVaultMsg(String(e)))}>
              {t("showVaultFile")}
            </button>
          </div>
          <div className="srow">
            <div>
              <div className="srow-title">{t("moveVault")}</div>
              <div className="srow-hint">{vaultMsg ?? t("moveVaultHint")}</div>
            </div>
            <div className="row">
              {s.vaultDir && (
                <button className="btn" onClick={() => void moveVault(true)}>
                  {t("moveVaultBack")}
                </button>
              )}
              <button className="btn" onClick={() => void moveVault(false)}>
                {t("chooseFolder")}
              </button>
            </div>
          </div>
        </section>

        <section className="card">
          <h2>{t("backup")}</h2>
          <p className="muted small">{t("backupHint")}</p>
          <div className="row">
            <button className="btn" onClick={doExport}>
              {t("exportBackup")}
            </button>
          </div>
          <div className="row">
            <input type="password" placeholder={t("backupPassword")} value={restorePw} onChange={(e) => setRestorePw(e.target.value)} />
            <button className="btn" onClick={doImport}>
              {t("importBackup")}
            </button>
          </div>
          <p className="muted small">
            {t("dataFolder")}: <code className="path">{props.dataDir}</code>
          </p>
        </section>
      </div>
    </div>
  );
}

function Row(props: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="srow">
      <div>
        <div className="srow-title">{props.title}</div>
        {props.hint && <div className="srow-hint">{props.hint}</div>}
      </div>
      {props.children}
    </div>
  );
}

function Switch(props: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <input type="checkbox" role="switch" className="sw" aria-label={props.label} checked={props.checked} onChange={(e) => props.onChange(e.target.checked)} />;
}
