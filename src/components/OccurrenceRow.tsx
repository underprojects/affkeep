import { formatDate, formatMoney, useI18n, type Dict } from "../lib/i18n";
import { useStore } from "../lib/store";
import type { Occurrence, OccurrenceState } from "../lib/types";
import { openExternal } from "./ui";

export const STATE_LABEL: Record<OccurrenceState, keyof Dict> = {
  upcoming: "stUpcoming",
  accruing: "stAccruing",
  ready: "stReady",
  requested: "stRequested",
  overdue: "stOverdue",
  received: "stReceived",
  skipped: "stSkipped",
  missed: "stMissed",
};

export function StatusBadge({ state }: { state: OccurrenceState }) {
  const { t } = useI18n();
  return <span className={`badge status-${state}`}>{t(STATE_LABEL[state])}</span>;
}

export function OccurrenceRow({ o }: { o: Occurrence }) {
  const { t, lang } = useI18n();
  const store = useStore();
  const n = o.network;
  const meta: string[] = [];
  if (n.balance != null) meta.push(`${t("balance")}: ${formatMoney(n.balance, n.currency, lang)}`);
  if (n.threshold != null) meta.push(`${t("threshold")}: ${formatMoney(n.threshold, n.currency, lang)}`);
  if (n.payoutMethods) meta.push(n.payoutMethods);
  const canRequest = n.requiresRequest && (o.state === "ready" || o.state === "accruing" || o.state === "upcoming");

  return (
    <div className={`occ occ-${o.state}`}>
      <div className="occ-main">
        <button className="link-btn occ-name" onClick={() => store.showNetwork(n.id)}>
          {n.name}
        </button>
        <div className="occ-sub">
          <StatusBadge state={o.state} />
          <span>{formatDate(o.date, lang)}</span>
          {o.payout?.amount != null && <span className="badge">{formatMoney(o.payout.amount, o.payout.currency, lang)}</span>}
          {o.expectedBy && o.state === "requested" && <span className="small">{t("expectedBy", { d: formatDate(o.expectedBy, lang) })}</span>}
          {o.state === "overdue" && <span className="small overdue-hint">{t("overdueHint")}</span>}
          {meta.length > 0 && <span className="muted small">{meta.join(" · ")}</span>}
        </div>
      </div>
      <div className="occ-actions">
        {canRequest && (
          <>
            {n.loginUrl && (
              <button className="btn small" onClick={() => openExternal(n.loginUrl)}>
                ↗ {t("login")}
              </button>
            )}
            <button className={`btn small ${o.state === "ready" ? "primary" : ""}`} onClick={() => store.markRequested(o)}>
              {t("markRequested")}
            </button>
            {o.state === "ready" && !o.fromBalance && (
              <button className="btn small" onClick={() => store.markSkipped(o)}>
                {t("skip")}
              </button>
            )}
          </>
        )}
        {(o.state === "requested" || o.state === "overdue") && (
          <>
            {o.state === "overdue" && n.loginUrl && (
              <button className="btn small" onClick={() => openExternal(n.loginUrl)}>
                ↗ {t("login")}
              </button>
            )}
            <button
              className="btn small primary"
              onClick={() => store.editPayout({ network: n, dueDate: o.payout ? o.payout.dueDate : o.date, existing: o.payout, status: "received" })}
            >
              {t("markReceived")}
            </button>
          </>
        )}
        {o.payout && (
          <button className="btn small ghost" onClick={() => store.undo(o)}>
            {t("undo")}
          </button>
        )}
      </div>
    </div>
  );
}
