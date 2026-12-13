import { useMemo } from "react";
import { formatMoney, useI18n } from "../lib/i18n";
import { dashboard, receivedTotals, todayISO } from "../lib/schedule";
import { useStore } from "../lib/store";
import { OccurrenceRow } from "./OccurrenceRow";
import { Recommended } from "./Recommended";
import type { RecommendedData } from "../lib/links";

export function Dashboard(props: { recommended: RecommendedData }) {
  const { t, lang } = useI18n();
  const store = useStore();
  const today = todayISO();
  const d = useMemo(() => dashboard(store.data, today), [store.data, today]);
  const totals = useMemo(() => receivedTotals(store.data, today.slice(0, 8) + "01", today), [store.data, today]);
  const active = store.data.networks.filter((n) => !n.archived);
  const netById = new Map(store.data.networks.map((n) => [n.id, n]));

  if (active.length === 0) {
    return (
      <div className="page">
        <div className="empty-hero">
          <p>{t("noNetworks")}</p>
          <button className="btn primary" onClick={() => store.editNetwork(null)}>
            + {t("addNetwork")}
          </button>
        </div>
        <Recommended data={props.recommended} />
      </div>
    );
  }

  return (
    <div className="page">
      <div className="stats">
        <div className="stat">
          <div className="stat-num">{d.toRequest.length}</div>
          <div className="stat-label">{t("toRequest")}</div>
        </div>
        <div className="stat">
          <div className="stat-num">{d.awaiting.length + d.awaitingAdhoc.length}</div>
          <div className="stat-label">{t("awaiting")}</div>
        </div>
        <div className="stat wide">
          <div className="stat-num">
            {Object.keys(totals).length === 0
              ? "—"
              : Object.entries(totals)
                  .map(([c, v]) => formatMoney(v, c, lang))
                  .join(" · ")}
          </div>
          <div className="stat-label">{t("receivedThisMonth")}</div>
        </div>
      </div>

      <section className="card">
        <h2>{t("toRequest")}</h2>
        {d.toRequest.length === 0 ? <p className="muted">{t("toRequestEmpty")}</p> : d.toRequest.map((o) => <OccurrenceRow key={o.network.id + o.date} o={o} />)}
      </section>

      <section className="card">
        <h2>{t("awaiting")}</h2>
        {d.awaiting.length === 0 && d.awaitingAdhoc.length === 0 ? (
          <p className="muted">{t("awaitingEmpty")}</p>
        ) : (
          <>
            {d.awaiting.map((o) => (
              <OccurrenceRow key={o.network.id + o.date} o={o} />
            ))}
            {d.awaitingAdhoc.map((p) => {
              const n = netById.get(p.networkId);
              if (!n) return null;
              return (
                <div className="occ occ-awaiting" key={p.id}>
                  <div className="occ-main">
                    <button className="link-btn occ-name" onClick={() => store.showNetwork(n.id)}>
                      {n.name}
                    </button>
                    <div className="occ-sub">
                      <span>{p.requestedAt}</span>
                      {p.amount != null && <span className="badge">{formatMoney(p.amount, p.currency, lang)}</span>}
                    </div>
                  </div>
                  <div className="occ-actions">
                    <button className="btn small primary" onClick={() => store.editPayout({ network: n, dueDate: null, existing: p, status: "received" })}>
                      {t("markReceived")}
                    </button>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </section>

      <section className="card">
        <h2>{t("upcoming")}</h2>
        {d.upcoming.length === 0 ? <p className="muted">{t("upcomingEmpty")}</p> : d.upcoming.map((o) => <OccurrenceRow key={o.network.id + o.date} o={o} />)}
      </section>

      <Recommended data={props.recommended} />
    </div>
  );
}
