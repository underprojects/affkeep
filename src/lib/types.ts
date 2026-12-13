export type Schedule =
  | { kind: "monthly"; days: number[] } // e.g. [1] or [1, 15]; 31 = last day of month
  | { kind: "weekly"; weekday: number; everyWeeks: number } // weekday 0 = Sunday
  | { kind: "interval"; everyDays: number } // counted from network.startDate
  | { kind: "none" };

export interface AffiliateLink {
  id: string;
  label: string;
  url: string;
  note: string;
}

export interface Network {
  id: string;
  name: string;
  loginUrl: string;
  login: string;
  password: string;
  links: AffiliateLink[];
  notes: string;
  holdDays: number | null;
  threshold: number | null;
  /** Balance entered by hand (API connectors may fill it later) */
  balance: number | null;
  balanceUpdatedAt: string | null;
  /** Days the network takes to pay after a request; null = not tracked */
  payoutPeriodDays: number | null;
  currency: string;
  payoutMethods: string;
  /** true = balance stays in the network until you request it */
  requiresRequest: boolean;
  schedule: Schedule;
  /** YYYY-MM-DD, reminders start from this date */
  startDate: string;
  archived: boolean;
  createdAt: string;
}

export type PayoutStatus = "requested" | "received" | "skipped";

export interface Payout {
  id: string;
  networkId: string;
  /** Scheduled date this record belongs to (YYYY-MM-DD), null for ad-hoc */
  dueDate: string | null;
  status: PayoutStatus;
  amount: number | null;
  currency: string;
  requestedAt: string | null;
  receivedAt: string | null;
  note: string;
}

export interface VaultData {
  version: 1;
  networks: Network[];
  payouts: Payout[];
}

export type UpdateMode = "auto" | "manual";

export interface Settings {
  language: "en" | "ru" | "es" | null;
  theme: "dark" | "light" | "system";
  showRecommended: boolean;
  offlineMode: boolean;
  updateMode: UpdateMode;
  autoLockMinutes: number;
  clipboardClearSeconds: number;
  notifications: boolean;
  notifyHour: number;
  backgroundReminders: boolean;
  minimizeToTray: boolean;
  launchAtLogin: boolean;
  lastSeenVersion: string | null;
  /** Custom vault folder (read-only here: changed through api.moveVault). */
  vaultDir?: string | null;
}

/**
 * Payout status, see docs/USER_GUIDE.md. Colours: gray, amber, blue, green, red.
 */
export type OccurrenceState =
  | "upcoming" // gray: payout day in the future
  | "accruing" // gray: payout day came, but the balance is below the threshold
  | "ready" // amber: time to request the payout
  | "requested" // blue: requested (or automatic payout pending), within the payout period
  | "overdue" // red: payout period after the request passed, money not received
  | "received" // green
  | "skipped" // gray
  | "missed"; // gray: older open date superseded by a newer one

export interface Occurrence {
  network: Network;
  /** Scheduled payout day, or the request date for ad-hoc payouts */
  date: string;
  state: OccurrenceState;
  payout: Payout | null;
  /** Created because the entered balance reached the threshold */
  fromBalance?: boolean;
  /** Date after which a requested payout counts as overdue */
  expectedBy?: string | null;
}
