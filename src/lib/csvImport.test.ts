import { describe, expect, it } from "vitest";
import { applyPlan, detectDelimiter, guessMapping, parseCsv, planImport, TEMPLATE_CSV } from "./csvImport";
import type { VaultData } from "./types";

describe("parseCsv", () => {
  it("handles quotes, escaped quotes, newlines and BOM", () => {
    const rows = parseCsv('﻿a,b,c\n"x, y","he said ""hi""","multi\nline"\r\n\n1,2,3');
    expect(rows).toEqual([
      ["a", "b", "c"],
      ["x, y", 'he said "hi"', "multi\nline"],
      ["1", "2", "3"],
    ]);
  });

  it("detects semicolons (Excel in many locales)", () => {
    expect(detectDelimiter("Name;Login;Password\nA;b;c")).toBe(";");
    expect(parseCsv("Name;Login\nA;b")).toEqual([
      ["Name", "Login"],
      ["A", "b"],
    ]);
  });
});

describe("guessMapping", () => {
  it("maps the template header completely", () => {
    const header = parseCsv(TEMPLATE_CSV)[0];
    const m = guessMapping(header);
    expect(m).toEqual([
      "name",
      "loginUrl",
      "login",
      "password",
      "affiliateLink",
      "linkLabel",
      "payoutDays",
      "requiresRequest",
      "threshold",
      "balance",
      "currency",
      "payoutPeriodDays",
      "holdDays",
      "payoutMethods",
      "notes",
    ]);
  });

  it("understands Russian headers and ignores unknown columns", () => {
    expect(guessMapping(["Партнёрка", "Логин", "Пароль", "Минималка", "Что-то ещё"])).toEqual(["name", "login", "password", "threshold", null]);
  });
});

describe("planImport", () => {
  const data: VaultData = {
    version: 1,
    networks: [
      {
        id: "e1",
        name: "Example Network",
        loginUrl: "",
        login: "old@example.com",
        password: "keep",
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
      },
    ],
    payouts: [],
  };
  const rows = parseCsv(TEMPLATE_CSV + "\n,no name row\nBad Url,ftp://x\nAuto Pay Network,https://x.example");

  it("adds new, skips duplicates and reports errors", () => {
    const plan = planImport(rows, guessMapping(rows[0]), data, "skip");
    expect(plan.toAdd.map((n) => n.name)).toEqual(["Auto Pay Network"]);
    expect(plan.skipped).toEqual(["Example Network", "Auto Pay Network"]);
    expect(plan.errors.map((e) => e.line)).toEqual([4, 5]);
    const auto = plan.toAdd[0];
    expect(auto.requiresRequest).toBe(false);
    expect(auto.schedule).toEqual({ kind: "monthly", days: [5] });
    expect(auto.currency).toBe("EUR");
    expect(auto.payoutPeriodDays).toBe(7);
  });

  it("updates duplicates without overwriting existing values", () => {
    const plan = planImport(rows, guessMapping(rows[0]), data, "update");
    expect(plan.toUpdate).toHaveLength(1);
    const merged = plan.toUpdate[0];
    expect(merged.id).toBe("e1");
    expect(merged.login).toBe("me@example.com");
    expect(merged.password).toBe("keep");
    expect(merged.threshold).toBe(50);
    expect(merged.links.map((l) => l.url)).toEqual(["https://example.com/?ref=123"]);
    const after = applyPlan(data, plan);
    expect(after.networks).toHaveLength(2);
    expect(after.networks[0].threshold).toBe(50);
  });
});

import templateFile from "../../docs/import-template.csv?raw";

describe("template file", () => {
  it("docs/import-template.csv matches the template in the app", () => {
    expect(templateFile.trim()).toBe(TEMPLATE_CSV.trim());
  });
});
