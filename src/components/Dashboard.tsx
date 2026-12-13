import { useMemo } from "react";
import { formatMoney, useI18n } from "../lib/i18n";
import { dashboard, receivedTotals, todayISO } from "../lib/schedule";
import { useStore } from "../lib/store";
import type { Occurrence } from "../lib/types";
import { OccurrenceRow } from "./OccurrenceRow";
import { Recommended } from "./Recommended";
import { PageHead } from "./PageHead";
import type { RecommendedData } from "../lib/links";

const key = (o: Occurrence) => `${o.network.id}|${o.date}|${o.payout?.id ?? ""}`;

export function Dashboard(props: { recommended: RecommendedData }) {
  const { t, lang } = useI18n();
  const store = useStore();
  const today = todayISO();
  const d = useMemo(() => dashboard(store.data, today), [store.data, today]);
  const totals = useMemo(() => receivedTotals(store.data, today.slice(0, 8) + "01", today), [store.data, today]);
  const active = store.data.networks.filter((n) => !n.archived);
  const overdue = d.requested.filter((o) => o.state === "overdue").length;

  const subtitle = new Date().toLocaleDateString(lang === "ru" ? "ru-RU" : "en-US", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const head = <PageHead title={t("navDashboard")} subtitle={subtitle} />;

  if (active.length === 0) {
    return (
      <div className="page">
        {head}
        <div className="empty-hero">
          <p>{t("noNetworks")}</p>
          <div className="row center">
            <button className="btn primary" onClick={() => store.editNetwork(null)}>
              + {t("addNetwork")}
            </button>
            <button className="btn" onClick={store.openImport}>
              ⬆ {t("importNav")}
            </button>
          </div>
        </div>
        {store.settings.showRecommended && <Recommended data={props.recommended} />}
      </div>
    );
  }

  return (
    <div className="page">
      {head}
      <div className="stats">
        <div className="stat stat-ready">
          <div className="stat-label">
            <span className="dot status-dot-ready" /> {t("toRequest")}
          </div>
          <div className="stat-num">{d.ready.length}</div>
        </div>
        <div className="stat stat-requested">
          <div className="stat-label">
            <span className="dot status-dot-requested" /> {t("awaiting")}
          </div>
          <div className="stat-num">
            {d.requested.length}
            {overdue > 0 && <span className="badge status-overdue stat-extra">{overdue} {t("stOverdue").toLowerCase()}</span>}
          </div>
        </div>
        <div className="stat wide stat-received">
          <div className="stat-label">
            <span className="dot status-dot-received" /> {t("receivedThisMonth")}
          </div>
          <div className="stat-num">
            {Object.keys(totals).length === 0
              ? "—"
              : Object.entries(totals)
                  .map(([c, v]) => formatMoney(v, c, lang))
                  .join(" · ")}
          </div>
        </div>
      </div>

      <section className="card">
        <h2>{t("toRequest")}</h2>
        {d.ready.length === 0 ? <p className="muted">{t("toRequestEmpty")}</p> : d.ready.map((o) => <OccurrenceRow key={key(o)} o={o} />)}
      </section>

      <section className="card">
        <h2>{t("awaiting")}</h2>
        {d.requested.length === 0 ? <p className="muted">{t("awaitingEmpty")}</p> : d.requested.map((o) => <OccurrenceRow key={key(o)} o={o} />)}
      </section>

      {d.accruing.length > 0 && (
        <section className="card">
          <h2>{t("accruingTitle")}</h2>
          {d.accruing.map((o) => (
            <OccurrenceRow key={key(o)} o={o} />
          ))}
        </section>
      )}

      <section className="card">
        <h2>{t("upcoming")}</h2>
        {d.upcoming.length === 0 ? <p className="muted">{t("upcomingEmpty")}</p> : d.upcoming.map((o) => <OccurrenceRow key={key(o)} o={o} />)}
      </section>

      {store.settings.showRecommended && <Recommended data={props.recommended} />}
    </div>
  );
}
