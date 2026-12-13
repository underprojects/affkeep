import { useEffect, useRef, useState, type ReactNode } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { api, isHttpUrl } from "../lib/api";
import { useI18n } from "../lib/i18n";

export function Modal(props: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Escape closes only the topmost dialog.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const all = document.querySelectorAll(".modal-backdrop");
      if (all[all.length - 1] === ref.current) props.onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [props]);
  return (
    <div ref={ref} className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && props.onClose()}>
      <div className={`modal ${props.wide ? "wide" : ""}`} role="dialog" aria-label={props.title}>
        <div className="modal-head">
          <h2>{props.title}</h2>
          <button className="icon" onClick={props.onClose} aria-label="close">
            ×
          </button>
        </div>
        {props.children}
      </div>
    </div>
  );
}

/** Copy button. `secret` = clear clipboard after the configured delay. */
export function CopyButton(props: { text: string; secret?: boolean; label?: string; small?: boolean }) {
  const { t } = useI18n();
  const [msg, setMsg] = useState<string | null>(null);
  const onClick = async () => {
    if (!props.text) return;
    try {
      const secs = await api.copy(props.text, !!props.secret);
      setMsg(secs ? t("copiedSecret", { s: secs }) : t("copied"));
    } catch {
      await navigator.clipboard.writeText(props.text);
      setMsg(t("copied"));
    }
    setTimeout(() => setMsg(null), 2500);
  };
  return (
    <button className={`btn ${props.small ? "small" : ""}`} onClick={onClick} disabled={!props.text} title={msg ?? undefined}>
      {msg ? "✓ " + (props.secret ? t("copied") : msg) : props.label ?? t("copy")}
    </button>
  );
}

/** Opens a link in the system browser (never inside the app). */
export function openExternal(url: string) {
  if (isHttpUrl(url)) void openUrl(url);
}

export function ExtLink(props: { href: string; children: ReactNode; className?: string }) {
  return (
    <a
      href={props.href}
      className={props.className}
      onClick={(e) => {
        e.preventDefault();
        openExternal(props.href);
      }}
    >
      {props.children}
    </a>
  );
}

export function Field(props: { label: string; hint?: string; error?: string | null; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{props.label}</span>
      {props.children}
      {props.error ? <span className="field-error">{props.error}</span> : props.hint ? <span className="field-hint">{props.hint}</span> : null}
    </label>
  );
}

export function Toast(props: { text: string | null }) {
  if (!props.text) return null;
  return <div className="toast">{props.text}</div>;
}
