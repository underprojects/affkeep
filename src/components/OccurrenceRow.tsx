import { formatDate, formatMoney, useI18n } from "../lib/i18n";
import { useStore } from "../lib/store";
import type { Occurrence } from "../lib/types";
import { openExternal } from "./ui";

export function OccurrenceRow({ o }: { o: Occurrence }) {
  const { t, lang } = useI18n();
  const store = useStore();
  const n = o.network;
  const meta: string[] = [];
  if (n.balance != null) meta.push(`${t("balance")}: ${formatMoney(n.balance, n.currency, lang)}`);
  if (n.threshold != null) meta.push(`${t("threshold")}: ${formatMoney(n.threshold, n.currency, lang)}`);
  if (n.holdDays != null) meta.push(`${t("holdDays")}: ${n.holdDays}`);
  if (n.payoutMethods) meta.push(n.payoutMethods);

  return (
    <div className={`occ occ-${o.state}`}>
      <div className="occ-main">
        <button className="link-btn occ-name" onClick={() => store.showNetwork(n.id)}>
          {n.name}
        </button>
        <div className="occ-sub">
          <span>{formatDate(o.date, lang)}</span>
          {o.state === "overdue" && <span className="badge red">{t("overdue")}</span>}
          {o.state === "due" && <span className="badge amber">{t("today")}</span>}
          {o.payout?.amount != null && <span className="badge">{formatMoney(o.payout.amount, o.payout.currency, lang)}</span>}
          {n.balance != null && n.threshold != null && n.balance >= n.threshold && <span className="badge">{t("balanceReady")}</span>}
          {meta.length > 0 && <span className="muted small">{meta.join(" · ")}</span>}
        </div>
      </div>
      <div className="occ-actions">
        {(o.state === "due" || o.state === "overdue" || (o.state === "upcoming" && n.requiresRequest)) && (
          <>
            {n.loginUrl && (
              <button className="btn small" onClick={() => openExternal(n.loginUrl)}>
                ↗ {t("login")}
              </button>
            )}
            <button className="btn small primary" onClick={() => store.markRequested(o)}>
              {t("markRequested")}
            </button>
            {o.state !== "upcoming" && (
              <button className="btn small" onClick={() => store.markSkipped(o)}>
                {t("skip")}
              </button>
            )}
          </>
        )}
        {o.state === "awaiting" && (
          <button
            className="btn small primary"
            onClick={() => store.editPayout({ network: n, dueDate: o.date, existing: o.payout, status: "received" })}
          >
            {t("markReceived")}
          </button>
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
