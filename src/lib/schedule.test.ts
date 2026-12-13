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

describe("occurrences and dashboard", () => {
  const data: VaultData = {
    version: 1,
    networks: [
      net(),
      net({ id: "n2", name: "Beta", requiresRequest: false, schedule: { kind: "monthly", days: [10] } }),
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
  };

  it("classifies states", () => {
    const occ = occurrences(data, "2026-01-01", "2026-03-31", "2026-03-01");
    const s = Object.fromEntries(occ.map((o) => [`${o.network.name} ${o.date}`, o.state]));
    expect(s["Alpha 2026-01-01"]).toBe("received");
    expect(s["Alpha 2026-02-01"]).toBe("awaiting");
    expect(s["Alpha 2026-03-01"]).toBe("due");
    expect(s["Beta 2026-02-10"]).toBe("awaiting");
    expect(s["Beta 2026-03-10"]).toBe("upcoming");
    expect(occ.some((o) => o.network.name === "Gamma")).toBe(false);
  });

  it("builds the dashboard", () => {
    const d = dashboard(data, "2026-03-02");
    expect(d.toRequest.map((o) => o.date)).toEqual(["2026-03-01"]);
    expect(d.toRequest[0].state).toBe("overdue");
    expect(d.upcoming.map((o) => `${o.network.name} ${o.date}`)).toEqual(["Beta 2026-03-10"]);
  });

  it("collapses several open past dates into one", () => {
    const weekly: VaultData = {
      version: 1,
      networks: [net({ schedule: { kind: "weekly", weekday: 1, everyWeeks: 1 } })],
      payouts: [],
    };
    const d = dashboard(weekly, "2026-01-28");
    expect(d.toRequest.map((o) => o.date)).toEqual(["2026-01-26"]);
    const occ = occurrences(weekly, "2026-01-01", "2026-01-28", "2026-01-28");
    expect(occ.filter((o) => o.state === "missed").length).toBe(3);
  });

  it("reminder entries carry dates and counts only", () => {
    const r = reminderEntries(data, "2026-03-02");
    expect(r[0]).toEqual({ date: "2026-03-01", count: 1 });
    expect(Object.keys(r[0])).toEqual(["date", "count"]);
  });

  it("sums received totals", () => {
    expect(receivedTotals(data, "2026-01-01", "2026-01-31")).toEqual({ USD: 50 });
  });
});
