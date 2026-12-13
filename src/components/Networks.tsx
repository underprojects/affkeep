import { useMemo, useState } from "react";
import { ask } from "@tauri-apps/plugin-dialog";
import { formatDate, formatMoney, useI18n } from "../lib/i18n";
import { addDays, occurrences, todayISO } from "../lib/schedule";
import { useStore } from "../lib/store";
import type { Network } from "../lib/types";
import { CopyButton, openExternal } from "./ui";
import { OccurrenceRow } from "./OccurrenceRow";
import { IconPlus, IconUpload } from "./icons";
import { EmptyNetworks } from "./EmptyState";

export function Networks(props: { selectedId: string | null; onSelect: (id: string | null) => void }) {
  const { t } = useI18n();
  const store = useStore();
  const [q, setQ] = useState("");
  const [archived, setArchived] = useState(false);
  const list = store.data.networks
    .filter((n) => archived || !n.archived)
    .filter((n) => !q || (n.name + " " + n.notes + " " + n.payoutMethods).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const selected = store.data.networks.find((n) => n.id === props.selectedId) ?? list[0] ?? null;

  return (
    <div className="split">
      <aside className="list">
        <div className="list-tools">
          <input placeholder={t("search")} value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn primary small" aria-label={t("addNetwork")} title={t("addNetwork")} onClick={() => store.editNetwork(null)}>
            <IconPlus />
          </button>
        </div>
        {list.map((n) => (
          <button key={n.id} className={`list-item ${selected?.id === n.id ? "active" : ""} ${n.archived ? "archived" : ""}`} onClick={() => props.onSelect(n.id)}>
            {n.name}
          </button>
        ))}
        <button className="btn small ghost import-btn" onClick={store.openImport}>
          <IconUpload /> {t("importNav")}
        </button>
        <label className="check small">
          <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} /> {t("showArchived")}
        </label>
      </aside>
      <div className="detail">{selected ? <NetworkDetail n={selected} /> : <EmptyNetworks />}</div>
    </div>
  );
}

function Secret({ value }: { value: string }) {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  if (!value) return <span className="muted">—</span>;
  return (
    <span className="secret">
      <code>{show ? value : "••••••••••"}</code>
      <button className="btn small ghost" onClick={() => setShow(!show)}>
        {show ? t("hide") : t("show")}
      </button>
      <CopyButton text={value} secret small />
    </span>
  );
}

function NetworkDetail({ n }: { n: Network }) {
  const { t, lang } = useI18n();
  const store = useStore();
  const today = todayISO();
  const next = useMemo(
    () => occurrences({ ...store.data, networks: [n] }, addDays(today, -45), addDays(today, 62), today).filter((o) => !["received", "skipped", "missed"].includes(o.state)).slice(0, 4),
    [store.data, n, today],
  );
  const history = store.data.payouts
    .filter((p) => p.networkId === n.id)
    .sort((a, b) => ((b.receivedAt ?? b.requestedAt ?? b.dueDate ?? "") > (a.receivedAt ?? a.requestedAt ?? a.dueDate ?? "") ? 1 : -1));

  const remove = async () => {
    if (!(await ask(t("confirmDelete"), { title: n.name, kind: "warning" }))) return;
    store.update((d) => ({ ...d, networks: d.networks.filter((x) => x.id !== n.id), payouts: d.payouts.filter((p) => p.networkId !== n.id) }));
  };
  const toggleArchive = () => store.update((d) => ({ ...d, networks: d.networks.map((x) => (x.id === n.id ? { ...x, archived: !x.archived } : x)) }));

  return (
    <div className="page">
      <div className="detail-head">
        <h1>{n.name}</h1>
        <div className="row">
          <button className="btn small" onClick={() => store.editNetwork(n)}>
            {t("edit")}
          </button>
          <button className="btn small ghost" onClick={toggleArchive}>
            {n.archived ? t("unarchive") : t("archive")}
          </button>
          <button className="btn small danger" onClick={remove}>
            {t("delete")}
          </button>
        </div>
      </div>

      <section className="card">
        <div className="kv">
          <span>{t("loginUrl")}</span>
          <span>
            {n.loginUrl ? (
              <button className="btn small" onClick={() => openExternal(n.loginUrl)}>
                ↗ {t("openLogin")}
              </button>
            ) : (
              <span className="muted">—</span>
            )}
          </span>
          <span>{t("login")}</span>
          <span className="secret">
            {n.login ? <code>{n.login}</code> : <span className="muted">—</span>}
            {n.login && <CopyButton text={n.login} small />}
          </span>
          <span>{t("password")}</span>
          <Secret value={n.password} />
          {n.holdDays != null && (
            <>
              <span>{t("holdDays")}</span>
              <span>{n.holdDays}</span>
            </>
          )}
          {n.balance != null && (
            <>
              <span>{t("balance")}</span>
              <span>
                <strong>{formatMoney(n.balance, n.currency, lang)}</strong>{" "}
                {n.balanceUpdatedAt && <span className="muted small">{t("balanceUpdated", { d: formatDate(n.balanceUpdatedAt, lang) })}</span>}
              </span>
            </>
          )}
          {n.threshold != null && (
            <>
              <span>{t("threshold")}</span>
              <span>{formatMoney(n.threshold, n.currency, lang)}</span>
            </>
          )}
          {n.payoutPeriodDays != null && (
            <>
              <span>{t("payoutPeriod")}</span>
              <span>{n.payoutPeriodDays}</span>
            </>
          )}
          {n.payoutMethods && (
            <>
              <span>{t("payoutMethods")}</span>
              <span>{n.payoutMethods}</span>
            </>
          )}
        </div>
        {n.notes && <p className="notes">{n.notes}</p>}
      </section>

      <section className="card">
        <h2>{t("myLinks")}</h2>
        {n.links.length === 0 && <p className="muted">—</p>}
        {n.links.map((l) => (
          <div className="aff-link" key={l.id}>
            <div className="aff-main">
              <strong>{l.label || "—"}</strong>
              <code className="url">{l.url}</code>
              {l.note && <span className="muted small">{l.note}</span>}
            </div>
            <CopyButton text={l.url} />
          </div>
        ))}
      </section>

      {next.length > 0 && (
        <section className="card">
          <h2>{t("schedule")}</h2>
          {next.map((o) => (
            <OccurrenceRow key={o.date + (o.payout?.id ?? "")} o={o} />
          ))}
        </section>
      )}

      <section className="card">
        <div className="row between">
          <h2>{t("history")}</h2>
          <button className="btn small" onClick={() => store.editPayout({ network: n, dueDate: null, existing: null, status: "received" })}>
            + {t("addPayout")}
          </button>
        </div>
        {history.length === 0 ? (
          <p className="muted">{t("historyEmpty")}</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{t("date")}</th>
                <th>{t("status")}</th>
                <th>{t("amount")}</th>
                <th>{t("note")}</th>
              </tr>
            </thead>
            <tbody>
              {history.map((p) => (
                <tr key={p.id} onClick={() => store.editPayout({ network: n, dueDate: p.dueDate, existing: p, status: p.status })} className="clickable">
                  <td>{formatDate((p.receivedAt ?? p.requestedAt ?? p.dueDate ?? today).slice(0, 10), lang)}</td>
                  <td>
                    <span className={`badge status-${p.status}`}>{p.status === "requested" ? t("stRequested") : p.status === "received" ? t("stReceived") : t("stSkipped")}</span>
                  </td>
                  <td>{p.amount != null ? formatMoney(p.amount, p.currency, lang) : "—"}</td>
                  <td className="muted">{p.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
