import { createContext, useContext } from "react";
import type { Network, Occurrence, Payout, Settings, VaultData } from "./types";

export interface Store {
  data: VaultData;
  settings: Settings;
  update: (fn: (d: VaultData) => VaultData) => void;
  saveSettings: (s: Settings) => Promise<void>;
  reloadSettings: () => Promise<void>;
  /** Opens the payout dialog for an occurrence or an ad-hoc payout. */
  editPayout: (args: { network: Network; dueDate: string | null; existing: Payout | null; status: Payout["status"] }) => void;
  markRequested: (o: Occurrence) => void;
  markManyRequested: (list: Occurrence[]) => void;
  openImport: () => void;
  markSkipped: (o: Occurrence) => void;
  undo: (o: Occurrence) => void;
  editNetwork: (n: Network | null) => void;
  showNetwork: (id: string) => void;
  toast: (text: string) => void;
}

export const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error("Store not available");
  return s;
}
