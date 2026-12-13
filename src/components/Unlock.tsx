import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { api, type VaultStatus } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { estimateBits } from "../lib/password";
import { StrengthMeter } from "./PasswordGenerator";
import { Field } from "./ui";
import { IconLock, Logo } from "./icons";

export function Unlock(props: { status: VaultStatus; onRefresh: () => void; onUnlocked: (vaultJson: string) => void }) {
  const { t } = useI18n();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const creating = !props.status.exists;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (creating) {
      if ([...pw].length < 8) return setError(t("pwTooShort"));
      if (pw !== pw2) return setError(t("pwMismatch"));
    }
    setBusy(true);
    try {
      const json = creating ? await api.create(pw) : await api.unlock(pw);
      setPw("");
      setPw2("");
      props.onUnlocked(json);
    } catch (err) {
      setError(creating ? String(err) : t("wrongPassword"));
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    const path = await open({ multiple: false, filters: [{ name: "AffKeep", extensions: ["akv", "bak"] }] });
    if (!path || typeof path !== "string") return;
    if (!pw) return setError(t("backupPassword"));
    setBusy(true);
    try {
      props.onUnlocked(await api.importBackup(path, pw));
    } catch {
      setError(t("wrongPassword"));
    } finally {
      setBusy(false);
    }
  };

  if (props.status.missingDir) {
    return (
      <div className="unlock">
        <div className="unlock-card">
          <div className="unlock-icon">
            <IconLock size={40} />
          </div>
          <h1>{t("vaultMissingTitle")}</h1>
          <p className="muted">{t("vaultMissingHint")}</p>
          <code className="path">{props.status.path}</code>
          <button className="btn primary block" onClick={props.onRefresh}>
            {t("tryAgain")}
          </button>
          <button
            className="btn block"
            onClick={async () => {
              await api.useDefaultVaultDir();
              props.onRefresh();
            }}
          >
            {t("useDefaultFolder")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="unlock">
      <form className="unlock-card" onSubmit={submit}>
        <div className="unlock-icon">{creating ? <Logo size={44} /> : <IconLock size={40} />}</div>
        <h1>{creating ? t("createTitle") : t("lockedTitle")}</h1>
        <p className="muted">{creating ? t("createHint") : t("lockedHint")}</p>
        <Field label={t("masterPassword")}>
          <input type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} disabled={busy} />
          {creating && pw && <StrengthMeter bits={estimateBits(pw)} />}
        </Field>
        {creating && (
          <Field label={t("repeatPassword")}>
            <input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} disabled={busy} />
          </Field>
        )}
        {error && <div className="error">{error}</div>}
        <button className="btn primary block" disabled={busy || !pw}>
          {busy ? t("working") : creating ? t("create") : t("unlock")}
        </button>
        <p className="encrypted-note">{t("encryptedNote")}</p>
        {creating && (
          <button type="button" className="btn link" onClick={restore} disabled={busy}>
            {t("restoreBackup")}
          </button>
        )}
      </form>
    </div>
  );
}
