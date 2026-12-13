import { describe, expect, it } from "vitest";
import { normalizeUrl } from "./api";

describe("normalizeUrl", () => {
  it("treats empty and bare prefix as no address", () => {
    expect(normalizeUrl("")).toBe("");
    expect(normalizeUrl("  https://  ")).toBe("");
    expect(normalizeUrl("http://")).toBe("");
  });
  it("adds https:// when the scheme is missing", () => {
    expect(normalizeUrl("example.com/login")).toBe("https://example.com/login");
    expect(normalizeUrl("partners.example.com:8443/x")).toBe("https://partners.example.com:8443/x");
    expect(normalizeUrl("//example.com")).toBe("https://example.com");
  });
  it("keeps http and https as typed", () => {
    expect(normalizeUrl("https://example.com/?ref=1")).toBe("https://example.com/?ref=1");
    expect(normalizeUrl("http://example.com")).toBe("http://example.com");
    expect(normalizeUrl("https://https://example.com")).toBe(null);
  });
  it("rejects garbage and other schemes", () => {
    expect(normalizeUrl("hello")).toBe(null);
    expect(normalizeUrl("my site.com")).toBe(null);
    expect(normalizeUrl("javascript:alert(1)")).toBe(null);
    expect(normalizeUrl("ftp://example.com")).toBe(null);
  });
});
