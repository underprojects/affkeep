import { describe, expect, it } from "vitest";
import { BUNDLED, validateRecommended } from "./links";

describe("validateRecommended", () => {
  it("accepts the bundled file", () => {
    expect(validateRecommended(BUNDLED)?.items.length).toBe(BUNDLED.items.length);
  });

  it("drops non-https and malformed items", () => {
    const r = validateRecommended({
      items: [
        { id: "a", title: "A", url: "javascript:alert(1)" },
        { id: "b", title: "B", url: "http://insecure.example" },
        { id: "c", title: "C", url: "https://ok.example", description: { en: "fine", ru: 5 } },
        "junk",
      ],
      about: { programsUrl: "ftp://x", officialSite: "https://evil.example" },
    });
    expect(r?.items.map((i) => i.id)).toEqual(["c"]);
    expect(r?.items[0].description).toEqual({ en: "fine" });
    expect(r?.about.programsUrl).toBe(BUNDLED.about.programsUrl);
    expect(r?.about.officialSite).toBe("https://affkeep.com");
  });

  it("rejects garbage", () => {
    expect(validateRecommended(null)).toBeNull();
    expect(validateRecommended({ items: "x" })).toBeNull();
  });
});
