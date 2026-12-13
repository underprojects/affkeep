import { describe, expect, it } from "vitest";
import { dashboard, occurrences, receivedTotals, reminderEntries, scheduleDates } from "./schedule";
import type { Network, VaultData } from "./types";

function net(partial: Partial<Network> = {}): Network {
  return {
    id: "n1",
    name: "Alpha",
    loginUrl: "",
    login: "",
    password: "",
    links: [],
    notes: "",
    holdDays: null,
    threshold: null,
    balance: null,
    balanceUpdatedAt: null,
    payoutPeriodDays: 14,
    currency: "USD",
    payoutMethods: "",
    requiresRequest: true,
    schedule: { kind: "monthly", days: [1] },
    startDate: "2026-01-01",
    archived: false,
    createdAt: "2026-01-01",
    ...partial,
  };
}

describe("scheduleDates", () => {
  it("monthly clamps to the last day of the month", () => {
    expect(scheduleDates({ kind: "monthly", days: [31] }, "2026-01-01", "2026-01-01", "2026-04-30")).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
      "2026-04-30",
    ]);
  });

  it("monthly supports several days and respects startDate", () => {
    expect(scheduleDates({ kind: "monthly", days: [15, 1] }, "2026-01-10", "2026-01-01", "2026-02-20")).toEqual([
      "2026-01-15",
      "2026-02-01",
      "2026-02-15",
    ]);
  });

  it("weekly with a two-week cycle", () => {
    // 2026-01-01 is a Thursday; first Monday after is 2026-01-05.
    expect(scheduleDates({ kind: "weekly", weekday: 1, everyWeeks: 2 }, "2026-01-01", "2026-01-01", "2026-02-10")).toEqual([
      "2026-01-05",
      "2026-01-19",
      "2026-02-02",
    ]);
  });

  it("interval counts from the start date, also when the window starts later", () => {
    expect(scheduleDates({ kind: "interval", everyDays: 10 }, "2026-01-01", "2026-01-15", "2026-02-05")).toEqual([
      "2026-01-21",
      "2026-01-31",
    ]);
  });

  it("none yields nothing", () => {
    expect(scheduleDates({ kind: "none" }, "2026-01-01", "2026-01-01", "2026-12-31")).toEqual([]);
  });
});

describe("statuses", () => {
  const base = (patch: Partial<VaultData> = {}): VaultData => ({
    version: 1,
    networks: [
      net(),
      net({ id: "n2", name: "Beta", requiresRequest: false, payoutPeriodDays: 5, schedule: { kind: "monthly", days: [10] } }),
      net({ id: "n3", name: "Gamma", archived: true }),
    ],
    payouts: [
      {
        id: "p1",
        networkId: "n1",
        dueDate: "2026-02-01",
        status: "requested",
        amount: 100,
        currency: "USD",
        requestedAt: "2026-02-01",
        receivedAt: null,
        note: "",
      },
      {
        id: "p2",
        networkId: "n1",
        dueDate: "2026-01-01",
        status: "received",
        amount: 50,
        currency: "USD",
        requestedAt: "2026-01-01",
        receivedAt: "2026-01-05",
        note: "",
      },
    ],
    ...patch,
  });

  it("classifies scheduled days", () => {
    const occ = occurrences(base(), "2026-01-01", "2026-03-31", "2026-02-10");
    const s = Object.fromEntries(occ.map((o) => [`${o.network.name} ${o.date}`, o.state]));
    expect(s["Alpha 2026-01-01"]).toBe("received");
    expect(s["Alpha 2026-02-01"]).toBe("requested"); // within 14 days
    expect(s["Alpha 2026-03-01"]).toBe("upcoming");
    expect(s["Beta 2026-02-10"]).toBe("requested"); // automatic payout, waiting
    expect(s["Beta 2026-01-10"]).toBe("missed");
    expect(occ.some((o) => o.network.name === "Gamma")).toBe(false);
  });

  it("requested turns overdue after the payout period", () => {
    const occ = occurrences(base(), "2026-02-01", "2026-02-01", "2026-02-16");
    expect(occ[0].state).toBe("overdue");
    expect(occ[0].expectedBy).toBe("2026-02-15");
    const untracked = base({ networks: [net({ payoutPeriodDays: null })] });
    expect(occurrences(untracked, "2026-02-01", "2026-02-01", "2026-06-01")[0].state).toBe("requested");
  });

  it("payout day is ready, or accruing when the balance is below the threshold", () => {
    const d = base({ payouts: [] });
    expect(occurrences(d, "2026-03-01", "2026-03-01", "2026-03-02")[0].state).toBe("ready");
    const low = base({ networks: [net({ balance: 20, threshold: 50 })], payouts: [] });
    expect(occurrences(low, "2026-03-01", "2026-03-01", "2026-03-02")[0].state).toBe("accruing");
  });

  it("balance at the threshold makes a network ready off-schedule", () => {
    const d = base({ networks: [net({ balance: 60, threshold: 50, schedule: { kind: "none" } })], payouts: [] });
    const dash = dashboard(d, "2026-03-05");
    expect(dash.ready).toHaveLength(1);
    expect(dash.ready[0].fromBalance).toBe(true);
    // Once requested (ad-hoc), it moves to Requested and is not ready again.
    const after: VaultData = {
      ...d,
      payouts: [{ id: "x", networkId: "n1", dueDate: null, status: "requested", amount: 60, currency: "USD", requestedAt: "2026-03-05", receivedAt: null, note: "" }],
    };
    const dash2 = dashboard(after, "2026-03-06");
    expect(dash2.ready).toHaveLength(0);
    expect(dash2.requested.map((o) => o.payout?.id)).toEqual(["x"]);
  });

  it("dashboard lists overdue first and keeps old requests", () => {
    const d = base({
      payouts: [
        { id: "old", networkId: "n1", dueDate: null, status: "requested", amount: 1, currency: "USD", requestedAt: "2025-10-01", receivedAt: null, note: "" },
      ],
    });
    const dash = dashboard(d, "2026-03-02");
    expect(dash.requested[0].payout?.id).toBe("old");
    expect(dash.requested[0].state).toBe("overdue");
  });

  it("collapses several open past dates into one", () => {
    const weekly: VaultData = {
      version: 1,
      networks: [net({ schedule: { kind: "weekly", weekday: 1, everyWeeks: 1 } })],
      payouts: [],
    };
    const d = dashboard(weekly, "2026-01-28");
    expect(d.ready.map((o) => o.date)).toEqual(["2026-01-26"]);
  });

  it("reminder entries carry dates and counts only", () => {
    const r = reminderEntries(base({ payouts: [] }), "2026-03-02");
    expect(r).toContainEqual({ date: "2026-03-01", count: 1 });
    expect(Object.keys(r[0])).toEqual(["date", "count"]);
    // Overdue requests remind from the day after the payout period.
    const r2 = reminderEntries(base(), "2026-02-10");
    expect(r2.some((e) => e.date === "2026-02-16")).toBe(true);
  });

  it("sums received totals", () => {
    expect(receivedTotals(base(), "2026-01-01", "2026-01-31")).toEqual({ USD: 50 });
  });
});
