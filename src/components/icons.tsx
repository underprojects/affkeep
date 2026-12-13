// Stroke icons (from the approved mockup). Decorative: hidden from screen readers.
import type { ReactNode } from "react";

function Svg({ size = 18, children, width = 2 }: { size?: number; children: ReactNode; width?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export const IconWallet = () => (
  <Svg>
    <path d="M3 7h15a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7zm0 0 2.5-3h11" />
    <circle cx="16.5" cy="13.5" r="1.2" />
  </Svg>
);
export const IconGrid = () => (
  <Svg>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </Svg>
);
export const IconCalendar = () => (
  <Svg>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </Svg>
);
export const IconKey = () => (
  <Svg>
    <circle cx="8" cy="15" r="4" />
    <path d="m11 12 9-9m-4 4 3 3m-6 0 2 2" />
  </Svg>
);
export const IconSettings = () => (
  <Svg>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1" />
  </Svg>
);
export const IconLock = ({ size = 18 }: { size?: number }) => (
  <Svg size={size} width={size > 24 ? 1.8 : 2}>
    <rect x="4" y="11" width="16" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </Svg>
);
export const IconInfo = () => (
  <Svg>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </Svg>
);
export const IconHeart = () => (
  <Svg>
    <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
  </Svg>
);
export const IconPlus = () => (
  <Svg size={16} width={2.4}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
export const IconUpload = () => (
  <Svg size={16}>
    <path d="M12 16V4m-5 5 5-5 5 5M4 20h16" />
  </Svg>
);
export const IconChevron = ({ dir }: { dir: "left" | "right" }) => (
  <Svg size={18}>
    <path d={dir === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
  </Svg>
);

/** AffKeep logo: shield with an upward arrow in a coin. */
export const Logo = ({ size = 30 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <path d="M16 2 4 7v8c0 7.5 5.1 13.3 12 15 6.9-1.7 12-7.5 12-15V7L16 2z" style={{ fill: "var(--acc)" }} />
    <circle cx="16" cy="16.5" r="6.2" style={{ fill: "none", stroke: "var(--acc-ink)", strokeWidth: 2 }} />
    <path d="M16 19.6v-6.2m-2.6 2.6 2.6-2.6 2.6 2.6" style={{ fill: "none", stroke: "var(--acc-ink)", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" }} />
  </svg>
);
