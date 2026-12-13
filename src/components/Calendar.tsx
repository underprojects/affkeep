import { useMemo, useState } from "react";
import { formatDate, useI18n, WEEKDAYS } from "../lib/i18n";
import { LOCALES } from "../lib/i18n";
import { occurrences, todayISO } from "../lib/schedule";
import { useStore } from "../lib/store";
import type { Occurrence, OccurrenceState } from "../lib/types";
import { OccurrenceRow, STATE_LABEL, StatusBadge } from "./OccurrenceRow";
import { PageHead } from "./PageHead";
import { IconChevron } from "./icons";

/** Order of statuses in day cells and the day panel: what needs action first. */
const ORDER: OccurrenceState[] = ["overdue", "ready", "requested", "accruing", "upcoming", "received", "skipped", "missed"];
const SEGMENT_GROUP: Record<OccurrenceState, OccurrenceState> = {
  overdue: "overdue",
  ready: "ready",
  requested: "requested",
  received: "received",
  accruing: "upcoming",
  upcoming: "upcoming",
  skipped: "upcoming",
  missed: "upcoming",
};

/** Counts per colour group for the bar in a day cell. */
function segments(list: Occurrence[]): [OccurrenceState, number][] {
  const m = new Map<OccurrenceState, number>();
  for (const o of list) m.set(SEGMENT_GROUP[o.state], (m.get(SEGMENT_GROUP[o.state]) ?? 0) + 1);
  return ORDER.filter((s) => m.has(s)).map((s) => [s, m.get(s)!]);
}

const keyOf = (o: Occurrence) => `${o.network.id}|${o.date}|${o.payout?.id ?? ""}`;
const requestable = (o: Occurrence) => o.network.requiresRequest && (o.state === "ready" || o.state === "accruing" || o.state === "upcoming");

function DayPanel({ date, list }: { date: string; list: Occurrence[] }) {
  const { t, lang } = useI18n();
  const store = useStore();
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const selectable = list.filter(requestable);
  const chosen = selectable.filter((o) => checked.has(keyOf(o)));
  const toggle = (k: string) => {
    const next = new Set(checked);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    setChecked(next);
  };
  return (
    <section className="card day-panel">
      <h2>{formatDate(date, lang)}</h2>
      {list.length === 0 ? (
        <p className="muted empty-note">{t("noEvents")}</p>
      ) : (
        <>
          <p className="muted small">{t("payoutsCount", { n: list.length })}</p>
          {selectable.length > 0 && (
            <div className="row">
              <label className="check small">
                <input
                  type="checkbox"
                  checked={chosen.length === selectable.length}
                  onChange={(e) => setChecked(e.target.checked ? new Set(selectable.map(keyOf)) : new Set())}
                />
                {t("selectAll")}
              </label>
              <span className="spacer" />
              <button
                className="btn small primary"
                disabled={chosen.length === 0}
                onClick={() => {
                  store.markManyRequested(chosen);
                  setChecked(new Set());
                }}
              >
                {t("daySelected")} ({chosen.length})
              </button>
            </div>
          )}
          {ORDER.map((state) => {
            const group = list.filter((o) => o.state === state);
            if (!group.length) return null;
            return (
              <div key={state} className="day-group">
                <div className="day-group-head">
                  <StatusBadge state={state} /> <span className="muted small">{group.length}</span>
                </div>
                {group.map((o) => (
                  <div className="day-row" key={keyOf(o)}>
                    {requestable(o) ? (
                      <input type="checkbox" checked={checked.has(keyOf(o))} onChange={() => toggle(keyOf(o))} />
                    ) : (
                      <span className="check-spacer" />
                    )}
                    <OccurrenceRow o={o} />
                  </div>
                ))}
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}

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
  const monthName = first.toLocaleDateString(LOCALES[lang], { month: "long", year: "numeric" });
  const move = (delta: number) => setYm(({ y, m }) => ({ y: m + delta < 0 ? y - 1 : m + delta > 11 ? y + 1 : y, m: (m + delta + 12) % 12 }));
  const dayList = byDay.get(selected) ?? [];

  return (
    <div className="page wide">
      <PageHead title={t("calTitle")} subtitle={t("calSubtitle")} />
      <div className="cal-toolbar">
        <button className="icon" aria-label="Previous month" onClick={() => move(-1)}>
          <IconChevron dir="left" />
        </button>
        <div className="month">{monthName}</div>
        <button className="icon" aria-label="Next month" onClick={() => move(1)}>
          <IconChevron dir="right" />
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
        <div className="cal-legend">
          {(["accruing", "ready", "requested", "received", "overdue"] as OccurrenceState[]).map((st) => (
            <span key={st}>
              <span className={`dot status-dot-${st}`} />
              {t(STATE_LABEL[st])}
            </span>
          ))}
        </div>
      </div>
      <div className="cal-layout">
        <div className="cal">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <div key={d} className="cal-head">
              {WEEKDAYS[lang][d]}
            </div>
          ))}
          {cells.map((iso, i) => {
            if (!iso) return <div key={"e" + i} className="cal-cell empty" />;
            const list = byDay.get(iso) ?? [];
            const segs = segments(list);
            return (
              <button
                key={iso}
                className={`cal-cell ${iso === today ? "today" : ""} ${iso === selected ? "selected" : ""}`}
                onClick={() => setSelected(iso)}
                title={list.map((o) => o.network.name).join(", ")}
              >
                <span className="cal-top">
                  <span className="cal-day">{Number(iso.slice(8))}</span>
                  {list.length > 0 && <span className="cal-count">{list.length}</span>}
                </span>
                {list.length > 0 && (
                  <>
                    <span className="cal-bar">
                      {segs.map(([group, n]) => (
                        <span key={group} className={`seg status-dot-${group}`} style={{ flexGrow: n }} />
                      ))}
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>
        <DayPanel key={selected} date={selected} list={dayList} />
      </div>
    </div>
  );
}
