import { useMemo, useState } from "react";
import { formatDate, useI18n, WEEKDAYS } from "../lib/i18n";
import { occurrences, todayISO } from "../lib/schedule";
import { useStore } from "../lib/store";
import type { Occurrence } from "../lib/types";
import { OccurrenceRow } from "./OccurrenceRow";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function Calendar() {
  const { t, lang } = useI18n();
  const store = useStore();
  const today = todayISO();
  const [ym, setYm] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  const [selected, setSelected] = useState(today);

  const first = new Date(ym.y, ym.m, 1);
  const dim = new Date(ym.y, ym.m + 1, 0).getDate();
  // Monday-first grid.
  const lead = (first.getDay() + 6) % 7;
  const from = `${ym.y}-${pad(ym.m + 1)}-01`;
  const to = `${ym.y}-${pad(ym.m + 1)}-${pad(dim)}`;
  const occ = useMemo(() => occurrences(store.data, from, to, today), [store.data, from, to, today]);
  const byDay = useMemo(() => {
    const m = new Map<string, Occurrence[]>();
    for (const o of occ) m.set(o.date, [...(m.get(o.date) ?? []), o]);
    return m;
  }, [occ]);

  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: dim }, (_, i) => `${ym.y}-${pad(ym.m + 1)}-${pad(i + 1)}`)];
  while (cells.length % 7) cells.push(null);
  const monthName = first.toLocaleDateString(lang === "ru" ? "ru-RU" : "en-US", { month: "long", year: "numeric" });
  const move = (delta: number) => setYm(({ y, m }) => ({ y: m + delta < 0 ? y - 1 : m + delta > 11 ? y + 1 : y, m: (m + delta + 12) % 12 }));
  const dayList = byDay.get(selected) ?? [];

  return (
    <div className="page">
      <div className="row between">
        <h1 className="cap">{monthName}</h1>
        <div className="row">
          <button className="btn small" onClick={() => move(-1)}>
            {t("prevMonth")}
          </button>
          <button
            className="btn small"
            onClick={() => {
              setYm({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 });
              setSelected(today);
            }}
          >
            {t("today")}
          </button>
          <button className="btn small" onClick={() => move(1)}>
            {t("nextMonth")}
          </button>
        </div>
      </div>
      <div className="cal">
        {[1, 2, 3, 4, 5, 6, 0].map((d) => (
          <div key={d} className="cal-head">
            {WEEKDAYS[lang][d]}
          </div>
        ))}
        {cells.map((iso, i) =>
          iso ? (
            <button key={iso} className={`cal-cell ${iso === today ? "today" : ""} ${iso === selected ? "selected" : ""}`} onClick={() => setSelected(iso)}>
              <span className="cal-day">{Number(iso.slice(8))}</span>
              <span className="cal-dots">
                {(byDay.get(iso) ?? []).slice(0, 6).map((o) => (
                  <span key={o.network.id + (o.payout?.id ?? "")} className={`dot status-dot-${o.state}`} title={o.network.name} />
                ))}
              </span>
              {(byDay.get(iso) ?? []).slice(0, 2).map((o) => (
                <span key={o.network.id + (o.payout?.id ?? "")} className="cal-label">
                  {o.network.name}
                </span>
              ))}
            </button>
          ) : (
            <div key={"e" + i} className="cal-cell empty" />
          ),
        )}
      </div>
      <section className="card">
        <h2>{formatDate(selected, lang)}</h2>
        {dayList.length === 0 ? <p className="muted">{t("noEvents")}</p> : dayList.map((o) => <OccurrenceRow key={o.network.id + (o.payout?.id ?? "")} o={o} />)}
      </section>
    </div>
  );
}
