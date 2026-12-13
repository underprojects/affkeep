import { useState } from "react";
import { useI18n } from "../lib/i18n";
import { installAndRestart, type FoundUpdate } from "../lib/updates";
import { Modal } from "./ui";

/** Minimal Markdown-ish rendering for release notes: lines and bullets only. */
export function Notes({ text }: { text: string }) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  return (
    <div className="notes-box">
      {lines.map((l, i) =>
        /^\s*[-*]\s+/.test(l) ? (
          <div key={i} className="bullet">
            • {l.replace(/^\s*[-*]\s+/, "")}
          </div>
        ) : /^#+\s/.test(l) ? (
          <strong key={i} className="block">
            {l.replace(/^#+\s/, "")}
          </strong>
        ) : (
          <p key={i}>{l}</p>
        ),
      )}
    </div>
  );
}

export function UpdateDialog(props: { update: FoundUpdate; onClose: () => void }) {
  const { t } = useI18n();
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const install = async () => {
    setError(null);
    setProgress("0%");
    try {
      await installAndRestart(props.update, setProgress);
    } catch (e) {
      setProgress(null);
      setError(String(e));
    }
  };
  return (
    <Modal title={`${t("whatsNew")}: ${t("updateAvailable", { v: props.update.version })}`} onClose={props.onClose}>
      <Notes text={props.update.notes || "—"} />
      {error && <div className="error">{error}</div>}
      <div className="modal-actions">
        <span className="spacer" />
        <button className="btn" onClick={props.onClose} disabled={!!progress}>
          {t("later")}
        </button>
        <button className="btn primary" onClick={install} disabled={!!progress}>
          {progress ? t("downloading", { p: progress }) : t("installRestart")}
        </button>
      </div>
    </Modal>
  );
}

export function WhatsNewDialog(props: { version: string; notes: string; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Modal title={`${t("whatsNew")}: ${t("updatedTo", { v: props.version })}`} onClose={props.onClose}>
      <Notes text={props.notes} />
      <div className="modal-actions">
        <span className="spacer" />
        <button className="btn primary" onClick={props.onClose}>
          {t("close")}
        </button>
      </div>
    </Modal>
  );
}
