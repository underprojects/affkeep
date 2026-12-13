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
  language: "en" | "ru" | null;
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
}

/** State of one scheduled payout date for one network. */
export type OccurrenceState =
  | "upcoming" // in the future, nothing to do yet
  | "due" // today: time to request
  | "overdue" // date passed and still not requested
  | "awaiting" // requested (or auto payout date passed), money not received yet
  | "received"
  | "skipped"
  // an older open date superseded by a newer one: the balance carries over,
  // so only the latest open date needs action
  | "missed";

export interface Occurrence {
  network: Network;
  date: string;
  state: OccurrenceState;
  payout: Payout | null;
}
