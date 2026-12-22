import { describe, expect, it } from "vitest";
import { assetColumn, mergeDay, parseCsv, report, snapshot, toCsv } from "./download-stats.mjs";

const row = (date, version, windows, extra = {}) => ({
  date, version, windows, mac: 0, linux: 0, mac_updates: 0, update_checks: 0, ...extra,
});

describe("download stats", () => {
  it("sorts release files into columns and ignores signatures", () => {
    expect(assetColumn("AffKeep_0.2.1_x64-setup.exe")).toBe("windows");
    expect(assetColumn("AffKeep_0.2.1_aarch64.dmg")).toBe("mac");
    expect(assetColumn("AffKeep_0.2.1_amd64.AppImage")).toBe("linux");
    expect(assetColumn("AffKeep_x64.app.tar.gz")).toBe("mac_updates");
    expect(assetColumn("latest.json")).toBe("update_checks");
    expect(assetColumn("AffKeep_0.2.1_x64-setup.exe.sig")).toBeNull();
  });

  it("skips drafts and adds up files of one system", () => {
    const assets = [{ name: "a.deb", download_count: 2 }, { name: "a.rpm", download_count: 3 }];
    const rows = snapshot([{ tag_name: "v1", draft: false, assets }, { tag_name: "v2", draft: true, assets }], "2026-12-22");
    expect(rows).toEqual([row("2026-12-22", "v1", 0, { linux: 5 })]);
  });

  it("round-trips CSV and replaces rows of the same day", () => {
    const rows = mergeDay([row("2026-12-21", "v1", 1), row("2026-12-22", "v1", 2)], [row("2026-12-22", "v1", 3)]);
    expect(parseCsv(toCsv(rows))).toEqual([row("2026-12-21", "v1", 1), row("2026-12-22", "v1", 3)]);
  });

  it("counts new downloads over the period, including a new version", () => {
    const r = report([
      row("2026-12-14", "v1", 5), row("2026-12-15", "v1", 10), row("2026-12-20", "v1", 12),
      row("2026-12-22", "v1", 13), row("2026-12-22", "v2", 4, { update_checks: 9 }),
    ]);
    expect(r).toMatchObject({ from: "2026-12-15", to: "2026-12-22", fullPeriod: true, newInstallers: 7, totalInstallers: 17 });
    expect(r.newInstallersByDay.map((d) => d.installers)).toEqual([2, 5]);
    expect(r.new.update_checks).toBe(9);
  });

  it("says when there is less history than the period", () => {
    expect(report([row("2026-12-21", "v1", 1), row("2026-12-22", "v1", 2)])).toMatchObject({ fullPeriod: false, newInstallers: 1 });
    expect(report([])).toBeNull();
  });
});
