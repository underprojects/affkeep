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

export function occurrenceState(network: Network, date: string, payout: Payout | null, today: string): OccurrenceState {
  if (payout) {
    if (payout.status === "received") return "received";
    if (payout.status === "skipped") return "skipped";
    return "awaiting";
  }
  if (!network.requiresRequest) {
    // Automatic payouts: nothing to request, we just wait for the money.
    return date <= today ? "awaiting" : "upcoming";
  }
  if (date === today) return "due";
  if (date < today) return "overdue";
  return "upcoming";
}

/** How far back unresolved dates are still shown as overdue. */
export const LOOKBACK_DAYS = 45;

export function occurrences(data: VaultData, from: string, to: string, today: string): Occurrence[] {
  const byKey = new Map<string, Payout>();
  for (const p of data.payouts) if (p.dueDate) byKey.set(`${p.networkId}|${p.dueDate}`, p);
  const out: Occurrence[] = [];
  for (const n of data.networks) {
    if (n.archived) continue;
    const own: Occurrence[] = [];
    for (const date of scheduleDates(n.schedule, n.startDate, from, to)) {
      const payout = byKey.get(`${n.id}|${date}`) ?? null;
      own.push({ network: n, date, payout, state: occurrenceState(n, date, payout, today) });
    }
    // Several open past dates for one network (e.g. missed weeks) need only
    // one action: keep the latest, mark the older ones as "missed".
    const open = own.filter((o) => !o.payout && o.date <= today && o.state !== "upcoming");
    for (const o of open.slice(0, -1)) o.state = "missed";
    out.push(...own);
  }
  out.sort((a, b) => (a.date === b.date ? a.network.name.localeCompare(b.network.name) : a.date < b.date ? -1 : 1));
  return out;
}

export interface Dashboard {
  toRequest: Occurrence[];
  awaiting: Occurrence[];
  upcoming: Occurrence[];
  /** Ad-hoc payouts (no scheduled date) that are requested but not received */
  awaitingAdhoc: Payout[];
}

export function dashboard(data: VaultData, today: string, upcomingDays = 14): Dashboard {
  const occ = occurrences(data, addDays(today, -LOOKBACK_DAYS), addDays(today, upcomingDays), today);
  return {
    toRequest: occ.filter((o) => o.state === "due" || o.state === "overdue"),
    awaiting: occ.filter((o) => o.state === "awaiting"),
    upcoming: occ.filter((o) => o.state === "upcoming"),
    awaitingAdhoc: data.payouts.filter((p) => !p.dueDate && p.status === "requested"),
  };
}

/**
 * Open payout dates for background notifications: only dates and counts,
 * never names. Includes overdue dates (they keep reminding) and the next
 * 60 days.
 */
export function reminderEntries(data: VaultData, today: string): { date: string; count: number }[] {
  const occ = occurrences(data, addDays(today, -LOOKBACK_DAYS), addDays(today, 60), today);
  const counts = new Map<string, number>();
  for (const o of occ) {
    if (o.state === "due" || o.state === "overdue" || o.state === "upcoming") {
      if (!o.network.requiresRequest) continue;
      counts.set(o.date, (counts.get(o.date) ?? 0) + 1);
    }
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
