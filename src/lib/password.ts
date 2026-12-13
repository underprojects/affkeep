// Password generator. Uses the OS CSPRNG (crypto.getRandomValues) with
// rejection sampling, so every character is uniformly random (no modulo bias).

export interface PasswordOptions {
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  /** Skip look-alike characters such as l, 1, I, O, 0 */
  avoidAmbiguous: boolean;
}

export const DEFAULT_PASSWORD_OPTIONS: PasswordOptions = {
  length: 20,
  lower: true,
  upper: true,
  digits: true,
  symbols: true,
  avoidAmbiguous: false,
};

const SETS = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digits: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.?/~",
};
const AMBIGUOUS = new Set("lI1O0o");

export const MIN_LENGTH = 8;
export const MAX_LENGTH = 128;

type Rng = (max: number) => number;

/** Uniform random integer in [0, max) from the CSPRNG. */
export function secureRandomInt(max: number): number {
  if (max <= 0 || max > 0x100000000) throw new Error("bad range");
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
}

function classes(o: PasswordOptions): string[] {
  const out: string[] = [];
  for (const k of ["lower", "upper", "digits", "symbols"] as const) {
    if (!o[k]) continue;
    const chars = o.avoidAmbiguous ? [...SETS[k]].filter((c) => !AMBIGUOUS.has(c)).join("") : SETS[k];
    out.push(chars);
  }
  return out;
}

/**
 * Generates a password with at least one character from every selected class.
 * Falls back to lowercase when nothing is selected.
 */
export function generatePassword(opts: PasswordOptions, rng: Rng = secureRandomInt): string {
  let sets = classes(opts);
  if (sets.length === 0) sets = [SETS.lower];
  const length = Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, Math.floor(opts.length) || MIN_LENGTH, sets.length));
  const all = sets.join("");
  const chars: string[] = sets.map((s) => s[rng(s.length)]);
  while (chars.length < length) chars.push(all[rng(all.length)]);
  // Fisher-Yates shuffle so the guaranteed characters are not at the start.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rng(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

/** Entropy in bits of a password generated with these options. */
export function entropyBits(opts: PasswordOptions): number {
  const pool = classes(opts).join("").length || SETS.lower.length;
  return Math.round(opts.length * Math.log2(pool));
}

export type Strength = "weak" | "fair" | "strong" | "excellent";

export function strengthOf(bits: number): Strength {
  if (bits < 50) return "weak";
  if (bits < 75) return "fair";
  if (bits < 100) return "strong";
  return "excellent";
}

/** Rough strength of any typed password (character pool × length). */
export function estimateBits(pw: string): number {
  if (!pw) return 0;
  let pool = 0;
  if (/[a-z]/.test(pw)) pool += 26;
  if (/[A-Z]/.test(pw)) pool += 26;
  if (/[0-9]/.test(pw)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(pw)) pool += 30;
  return Math.round(pw.length * Math.log2(pool || 1));
}
