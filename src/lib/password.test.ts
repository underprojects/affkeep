import { describe, expect, it } from "vitest";
import { DEFAULT_PASSWORD_OPTIONS, entropyBits, estimateBits, generatePassword, secureRandomInt, strengthOf } from "./password";

describe("password generator", () => {
  it("respects length and includes every selected class", () => {
    for (let i = 0; i < 200; i++) {
      const p = generatePassword({ ...DEFAULT_PASSWORD_OPTIONS, length: 12 });
      expect(p).toHaveLength(12);
      expect(p).toMatch(/[a-z]/);
      expect(p).toMatch(/[A-Z]/);
      expect(p).toMatch(/[0-9]/);
      expect(p).toMatch(/[^a-zA-Z0-9]/);
    }
  });

  it("uses only the selected classes", () => {
    const p = generatePassword({ ...DEFAULT_PASSWORD_OPTIONS, upper: false, symbols: false, length: 64 });
    expect(p).toMatch(/^[a-z0-9]+$/);
  });

  it("avoids ambiguous characters when asked", () => {
    const p = generatePassword({ ...DEFAULT_PASSWORD_OPTIONS, avoidAmbiguous: true, length: 128 });
    expect(p).not.toMatch(/[lI1O0o]/);
  });

  it("clamps length and falls back when nothing selected", () => {
    expect(generatePassword({ ...DEFAULT_PASSWORD_OPTIONS, length: 2 })).toHaveLength(8);
    const p = generatePassword({ length: 10, lower: false, upper: false, digits: false, symbols: false, avoidAmbiguous: false });
    expect(p).toMatch(/^[a-z]{10}$/);
  });

  it("random ints stay in range and cover it", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const n = secureRandomInt(7);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(7);
      seen.add(n);
    }
    expect(seen.size).toBe(7);
  });

  it("rates strength", () => {
    expect(strengthOf(entropyBits(DEFAULT_PASSWORD_OPTIONS))).toBe("excellent");
    expect(strengthOf(estimateBits("12345678"))).toBe("weak");
  });
});
