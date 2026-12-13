import type { Network, Occurrence, OccurrenceState, Payout, Schedule, VaultData } from "./types";

// All dates are local calendar dates in "YYYY-MM-DD" form. We do the math
// in UTC to avoid DST surprises.

export function toISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function parseISO(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function todayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toISO(d);
}

function daysInMonth(y: number, m0: number): number {
  return new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
}

function daysBetween(a: string, b: string): number {
  return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86400000);
}

/** All scheduled dates of `schedule` within [from, to] (inclusive). */
export function scheduleDates(schedule: Schedule, startDate: string, from: string, to: string): string[] {
  const lo = from > startDate ? from : startDate;
  if (lo > to) return [];
  const out: string[] = [];
  switch (schedule.kind) {
    case "none":
      return [];
    case "monthly": {
      const days = [...new Set(schedule.days.filter((d) => d >= 1 && d <= 31))].sort((a, b) => a - b);
      if (!days.length) return [];
      const start = parseISO(lo);
      let y = start.getUTCFullYear();
      let m = start.getUTCMonth();
      for (let guard = 0; guard < 240; guard++) {
        const dim = daysInMonth(y, m);
        const seen = new Set<number>();
        for (const d of days) {
          const day = Math.min(d, dim);
          if (seen.has(day)) continue;
          seen.add(day);
          const iso = toISO(new Date(Date.UTC(y, m, day)));
          if (iso > to) return out;
          if (iso >= lo) out.push(iso);
        }
        m++;
        if (m > 11) {
          m = 0;
          y++;
        }
      }
      return out;
    }
    case "weekly": {
      const every = Math.max(1, Math.floor(schedule.everyWeeks || 1));
      // First matching weekday on/after startDate anchors the cycle.
      const s = parseISO(startDate);
      const shift = (schedule.weekday - s.getUTCDay() + 7) % 7;
      const anchor = addDays(startDate, shift);
      return stepDates(anchor, every * 7, lo, to);
    }
    case "interval": {
      const every = Math.max(1, Math.floor(schedule.everyDays || 1));
      return stepDates(startDate, every, lo, to);
    }
  }
}

function stepDates(anchor: string, step: number, lo: string, to: string): string[] {
  const out: string[] = [];
  let k = Math.max(0, Math.ceil(daysBetween(anchor, lo) / step));
  for (let guard = 0; guard < 2000; guard++, k++) {
    const iso = addDays(anchor, k * step);
    if (iso > to) break;
    if (iso >= lo) out.push(iso);
  }
  return out;
}

export function belowThreshold(n: Network): boolean {
  return n.balance != null && n.threshold != null && n.balance < n.threshold;
}

export function thresholdReached(n: Network): boolean {
  return n.balance != null && n.threshold != null && n.balance >= n.threshold;
}

/** Last day the network may take to pay a payout requested on `requestedAt`. */
export function expectedBy(n: Network, requestedAt: string | null): string | null {
  if (n.payoutPeriodDays == null || !requestedAt) return null;
  return addDays(requestedAt.slice(0, 10), n.payoutPeriodDays);
}

function requestedState(n: Network, since: string | null, today: string): { state: OccurrenceState; expectedBy: string | null } {
  const by = expectedBy(n, since);
  return { state: by && today > by ? "overdue" : "requested", expectedBy: by };
}

export function occurrenceState(network: Network, date: string, payout: Payout | null, today: string): OccurrenceState {
  return describe(network, date, payout, today).state;
}

function describe(n: Network, date: string, payout: Payout | null, today: string): { state: OccurrenceState; expectedBy: string | null } {
  if (payout) {
    if (payout.status === "received") return { state: "received", expectedBy: null };
    if (payout.status === "skipped") return { state: "skipped", expectedBy: null };
    return requestedState(n, payout.requestedAt ?? date, today);
  }
  if (date > today) return { state: "upcoming", expectedBy: null };
  // Automatic payouts: nothing to request, the payout day starts the wait.
  if (!n.requiresRequest) return requestedState(n, date, today);
  if (belowThreshold(n)) return { state: "accruing", expectedBy: null };
  return { state: "ready", expectedBy: null };
}

/** How far back unresolved dates are still shown. */
export const LOOKBACK_DAYS = 45;

/**
 * Everything to show for [from, to]: scheduled payout days, ad-hoc payouts
 * (no scheduled day) and "ready" items created by a balance that reached the
 * threshold.
 */
export function occurrences(data: VaultData, from: string, to: string, today: string): Occurrence[] {
  const byKey = new Map<string, Payout>();
  for (const p of data.payouts) if (p.dueDate) byKey.set(`${p.networkId}|${p.dueDate}`, p);
  const out: Occurrence[] = [];
  for (const n of data.networks) {
    if (n.archived) continue;
    const own: Occurrence[] = [];
    for (const date of scheduleDates(n.schedule, n.startDate, from, to)) {
      const payout = byKey.get(`${n.id}|${date}`) ?? null;
      own.push({ network: n, date, payout, ...describe(n, date, payout, today) });
    }
    // Several open past dates for one network (e.g. missed weeks) need only
    // one action: keep the latest, mark the older ones as "missed".
    const open = own.filter((o) => !o.payout && o.date <= today && o.state !== "upcoming");
    for (const o of open.slice(0, -1)) o.state = "missed";

    // Ad-hoc payouts, placed on their request (or receive) date.
    for (const p of data.payouts) {
      if (p.networkId !== n.id || p.dueDate) continue;
      const date = (p.requestedAt ?? p.receivedAt ?? today).slice(0, 10);
      if (date < from || date > to) continue;
      own.push({ network: n, date, payout: p, ...describe(n, date, p, today) });
    }

    // Balance reached the threshold: ready to request now, even off-schedule.
    const pending = own.some((o) => o.state === "ready" || o.state === "requested" || o.state === "overdue");
    if (n.requiresRequest && thresholdReached(n) && !pending && today >= from && today <= to) {
      own.push({ network: n, date: today, payout: null, state: "ready", fromBalance: true, expectedBy: null });
    }
    out.push(...own);
  }
  out.sort((a, b) => (a.date === b.date ? a.network.name.localeCompare(b.network.name) : a.date < b.date ? -1 : 1));
  return out;
}

export interface Dashboard {
  ready: Occurrence[];
  /** Requested and overdue, overdue first */
  requested: Occurrence[];
  accruing: Occurrence[];
  upcoming: Occurrence[];
}

export function dashboard(data: VaultData, today: string, upcomingDays = 14): Dashboard {
  const occ = occurrences(data, addDays(today, -LOOKBACK_DAYS), addDays(today, upcomingDays), today);
  // Requested payouts can be older than the lookback window: add them.
  const older = occurrences(data, "0000-01-01", addDays(today, -LOOKBACK_DAYS - 1), today).filter(
    (o) => o.state === "requested" || o.state === "overdue",
  );
  const all = [...older, ...occ];
  return {
    ready: all.filter((o) => o.state === "ready"),
    requested: [...all.filter((o) => o.state === "overdue"), ...all.filter((o) => o.state === "requested")],
    accruing: all.filter((o) => o.state === "accruing"),
    upcoming: all.filter((o) => o.state === "upcoming"),
  };
}

/**
 * Dates that need attention, for background notifications: only dates and
 * counts, never names. A payout day counts when the payout will be ready to
 * request; a requested payout counts from the day after its payout period.
 */
export function reminderEntries(data: VaultData, today: string): { date: string; count: number }[] {
  const occ = occurrences(data, addDays(today, -LOOKBACK_DAYS), addDays(today, 60), today);
  const counts = new Map<string, number>();
  const add = (d: string) => counts.set(d, (counts.get(d) ?? 0) + 1);
  for (const o of occ) {
    const n = o.network;
    if (o.state === "ready") add(o.fromBalance ? today : o.date);
    else if (o.state === "upcoming" && n.requiresRequest && !belowThreshold(n)) add(o.date);
    else if ((o.state === "requested" || o.state === "overdue") && o.expectedBy) add(addDays(o.expectedBy, 1));
  }
  return [...counts.entries()].sort().map(([date, count]) => ({ date, count }));
}

/** Sum of received amounts per currency within [from, to]. */
export function receivedTotals(data: VaultData, from: string, to: string): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const p of data.payouts) {
    if (p.status !== "received" || p.amount == null || !p.receivedAt) continue;
    const d = p.receivedAt.slice(0, 10);
    if (d < from || d > to) continue;
    totals[p.currency || "USD"] = (totals[p.currency || "USD"] ?? 0) + p.amount;
  }
  return totals;
}
