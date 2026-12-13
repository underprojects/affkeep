import { useMemo, useState } from "react";
import { open, save } from "@tauri-apps/plugin-dialog";
import { api } from "../lib/api";
import { applyPlan, guessMapping, IMPORT_FIELDS, parseCsv, planImport, TEMPLATE_CSV, type DuplicateMode, type ImportField, type Mapping } from "../lib/csvImport";
import { useI18n, type Dict } from "../lib/i18n";
import { useStore } from "../lib/store";
import { Modal } from "./ui";

const FIELD_LABEL: Record<ImportField, keyof Dict> = {
  name: "name",
  loginUrl: "loginUrl",
  login: "login",
  password: "password",
  affiliateLink: "linkUrl",
  linkLabel: "linkLabel",
  payoutDays: "schMonthly",
  requiresRequest: "requiresRequest",
  threshold: "threshold",
  balance: "balance",
  currency: "currency",
  payoutPeriodDays: "payoutPeriod",
  holdDays: "holdDays",
  payoutMethods: "payoutMethods",
  notes: "notes",
};

export async function downloadTemplate(onDone: (msg: string) => void) {
  const path = await save({ defaultPath: "affkeep-import-template.csv", filters: [{ name: "CSV", extensions: ["csv"] }] });
  if (!path) return;
  try {
    await api.saveCsvFile(path, TEMPLATE_CSV + "\n");
    onDone("✓ " + path);
  } catch (e) {
    onDone(String(e));
  }
}

export function ImportWizard(props: { onClose: () => void }) {
  const { t } = useI18n();
  const store = useStore();
  const [rows, setRows] = useState<string[][] | null>(null);
  const [fileName, setFileName] = useState("");
  const [mapping, setMapping] = useState<Mapping>([]);
  const [mode, setMode] = useState<DuplicateMode>("skip");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ added: number; updated: number } | null>(null);

  const plan = useMemo(() => (rows ? planImport(rows, mapping, store.data, mode) : null), [rows, mapping, store.data, mode]);
  const hasName = mapping.includes("name");

  const pick = async () => {
    setError(null);
    const path = await open({ multiple: false, filters: [{ name: "CSV", extensions: ["csv", "txt"] }] });
    if (!path || typeof path !== "string") return;
    try {
      const parsed = parseCsv(await api.readImportFile(path));
      if (parsed.length < 2) return setError(t("importEmpty"));
      setRows(parsed);
      setMapping(guessMapping(parsed[0]));
      setFileName(path.split(/[\\/]/).pop() ?? path);
    } catch (e) {
      setError(String(e));
    }
  };

  const run = () => {
    if (!plan) return;
    store.update((d) => applyPlan(d, plan));
    setDone({ added: plan.toAdd.length, updated: plan.toUpdate.length });
  };

  if (done) {
    return (
      <Modal title={t("importTitle")} onClose={props.onClose}>
        <p>
          <strong>{t("importDone", { a: done.added, u: done.updated })}</strong>
        </p>
        <div className="warning">⚠ {t("importDeleteSource", { f: fileName })}</div>
        <div className="modal-actions">
          <span className="spacer" />
          <button className="btn primary" onClick={props.onClose}>
            {t("close")}
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={t("importTitle")} onClose={props.onClose} wide>
      {!rows ? (
        <>
          <p>{t("importIntro")}</p>
          <ul className="muted small">
            <li>{t("importHowSheets")}</li>
            <li>{t("importHowExcel")}</li>
          </ul>
          {error && <div className="error">{error}</div>}
          <div className="row">
            <button className="btn primary" onClick={pick}>
              {t("importChoose")}
            </button>
            <button className="btn" onClick={() => downloadTemplate(store.toast)}>
              ⬇ {t("importTemplate")}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="muted small">
            {fileName} · {rows.length - 1} {t("importRows")}
          </p>
          <h3>{t("importMapping")}</h3>
          <div className="map-table">
            {rows[0].map((h, i) => (
              <div className="map-row" key={i}>
                <span className="map-head">{h || `#${i + 1}`}</span>
                <span className="map-sample muted small">{mapping[i] === "password" ? "••••••" : rows[1]?.[i] ?? ""}</span>
                <select
                  value={mapping[i] ?? ""}
                  onChange={(e) => {
                    const v = (e.target.value || null) as ImportField | null;
                    setMapping(mapping.map((m, j) => (j === i ? v : v && m === v ? null : m)));
                  }}
                >
                  <option value="">— {t("importIgnore")} —</option>
                  {IMPORT_FIELDS.map((f) => (
                    <option key={f} value={f}>
                      {t(FIELD_LABEL[f])}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          {!hasName && <div className="error">{t("importNeedName")}</div>}

          <h3>{t("importDuplicates")}</h3>
          <label className="check">
            <input type="radio" checked={mode === "skip"} onChange={() => setMode("skip")} /> {t("importSkip")}
          </label>
          <label className="check">
            <input type="radio" checked={mode === "update"} onChange={() => setMode("update")} /> {t("importUpdate")}
          </label>

          {plan && hasName && (
            <div className="import-summary">
              <span className="badge status-received">
                {t("importWillAdd")}: {plan.toAdd.length}
              </span>
              <span className="badge status-requested">
                {t("importWillUpdate")}: {plan.toUpdate.length}
              </span>
              <span className="badge status-upcoming">
                {t("importWillSkip")}: {plan.skipped.length}
              </span>
              <span className={`badge ${plan.errors.length ? "status-overdue" : "status-upcoming"}`}>
                {t("importErrors")}: {plan.errors.length}
              </span>
            </div>
          )}
          {plan && hasName && plan.errors.length > 0 && (
            <ul className="small error-list">
              {plan.errors.slice(0, 8).map((e) => (
                <li key={e.line}>
                  {t("importLine", { n: e.line })}: {e.errors.join("; ")}
                </li>
              ))}
              {plan.errors.length > 8 && <li>…</li>}
            </ul>
          )}
          {plan && hasName && plan.toAdd.length > 0 && (
            <p className="muted small">
              {t("importWillAdd")}: {plan.toAdd.slice(0, 6).map((n) => n.name).join(", ")}
              {plan.toAdd.length > 6 ? "…" : ""}
            </p>
          )}

          <div className="modal-actions">
            <button className="btn ghost" onClick={() => setRows(null)}>
              {t("importOther")}
            </button>
            <span className="spacer" />
            <button className="btn" onClick={props.onClose}>
              {t("cancel")}
            </button>
            <button className="btn primary" disabled={!plan || !hasName || plan.toAdd.length + plan.toUpdate.length === 0} onClick={run}>
              {t("importRun", { n: (plan?.toAdd.length ?? 0) + (plan?.toUpdate.length ?? 0) })}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
