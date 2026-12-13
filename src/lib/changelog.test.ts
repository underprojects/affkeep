import { describe, expect, it } from "vitest";
import { changelogFor, versionGt } from "./changelog";

const md = `# Changelog

## [0.2.0] - 2027-01-10
- New thing

## [0.1.0] - 2026-12-13
- First release
`;

describe("changelog", () => {
  it("extracts a version section", () => {
    expect(changelogFor("0.2.0", md)).toBe("- New thing");
    expect(changelogFor("0.1.0", md)).toBe("- First release");
    expect(changelogFor("9.9.9", md)).toBeNull();
  });

  it("compares versions", () => {
    expect(versionGt("0.10.0", "0.9.9")).toBe(true);
    expect(versionGt("0.1.0", "0.1.0")).toBe(false);
    expect(versionGt("0.1.0", "0.2.0")).toBe(false);
  });
});
