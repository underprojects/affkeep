import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { api, parseVault, uid, type VaultStatus } from "./lib/api";
import { changelogFor, versionGt } from "./lib/changelog";
import { I18nContext, makeT, type Lang } from "./lib/i18n";
import { BUNDLED, fetchRecommended, type RecommendedData } from "./lib/links";
import { reminderEntries, todayISO } from "./lib/schedule";
import { StoreContext, type Store } from "./lib/store";
import type { Network, Occurrence, Payout, Settings, VaultData } from "./lib/types";
import { checkForUpdate, type FoundUpdate } from "./lib/updates";
import { About } from "./components/About";
import { Calendar } from "./components/Calendar";
import { Dashboard } from "./components/Dashboard";
import { ImportWizard } from "./components/ImportWizard";
import { NetworkForm } from "./components/NetworkForm";
import { Networks } from "./components/Networks";
import { PasswordGenerator } from "./components/PasswordGenerator";
import { PayoutDialog } from "./components/PayoutDialog";
import { Recommended } from "./components/Recommended";
import { SettingsPage } from "./components/SettingsPage";
import { hasSupportOptions } from "./components/Support";
import { Unlock } from "./components/Unlock";
import { UpdateDialog, WhatsNewDialog } from "./components/UpdateDialog";
import { Toast } from "./components/ui";
import { IconCalendar, IconGrid, IconHeart, IconInfo, IconKey, IconLock, IconSettings, IconWallet, Logo } from "./components/icons";

/** Sets a status on one payout day; requesting moves the balance into the amount. */
function withStatus(d: VaultData, o: Occurrence, status: Payout["status"]): VaultData {
  const n = d.networks.find((x) => x.id === o.network.id) ?? o.network;
  const useBalance = status === "requested" && n.balance != null && n.balance > 0;
  const p: Payout = {
    id: o.payout?.id ?? uid(),
    networkId: n.id,
    // Off-schedule requests (balance reached the threshold) are ad-hoc.
    dueDate: o.fromBalance ? null : o.payout?.dueDate ?? o.date,
    status,
    amount: o.payout?.amount ?? (useBalance ? n.balance : null),
    currency: o.payout?.currency ?? n.currency,
    requestedAt: status === "requested" ? todayISO() : o.payout?.requestedAt ?? null,
    receivedAt: null,
    note: o.payout?.note ?? "",
  };
  return {
    ...d,
    payouts: [...d.payouts.filter((x) => x.id !== p.id), p],
    networks: useBalance ? d.networks.map((x) => (x.id === n.id ? { ...x, balance: 0, balanceUpdatedAt: todayISO() } : x)) : d.networks,
  };
}

type View = "dashboard" | "networks" | "calendar" | "settings" | "about";

interface PayoutEdit {
  network: Network;
  dueDate: string | null;
  existing: Payout | null;
  status: Payout["status"];
}

export default function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [info, setInfo] = useState({ version: "0.0.0", dataDir: "", shortcutAvailable: false });
  const [vstatus, setVstatus] = useState<VaultStatus>({ exists: false, unlocked: false, path: "", missingDir: false });
  const [data, setData] = useState<VaultData | null>(null);
  const dataRef = useRef<VaultData | null>(null);
  const [view, setView] = useState<View>("dashboard");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Network | null | undefined>(undefined);
  const [payoutEdit, setPayoutEdit] = useState<PayoutEdit | null>(null);
  const [update, setUpdate] = useState<FoundUpdate | null>(null);
  const [whatsNew, setWhatsNew] = useState<{ version: string; notes: string } | null>(null);
  const [recommended, setRecommended] = useState<RecommendedData>(BUNDLED);
  const [toastText, setToastText] = useState<string | null>(null);
  const [genOpen, setGenOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  // English is the default UI language; others are opt-in in Settings.
  const lang: Lang = settings?.language ?? "en";
  const t = useMemo(() => makeT(lang), [lang]);

  // Theme: dark (default), light, or follow the system.
  useEffect(() => {
    const theme = settings?.theme ?? "dark";
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const apply = () => {
      const light = theme === "light" || (theme === "system" && mq.matches);
      if (light) document.documentElement.dataset.theme = "light";
      else delete document.documentElement.dataset.theme;
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [settings?.theme]);

  const toast = useCallback((text: string) => {
    setToastText(text);
    setTimeout(() => setToastText(null), 3000);
  }, []);

  // ---- boot: settings, version, "what's new", recommended links, updates
  useEffect(() => {
    (async () => {
      const [s, i, st] = await Promise.all([api.getSettings(), api.appInfo(), api.status()]);
      setInfo(i);
      setVstatus(st);
      let current = s;
      if (s.lastSeenVersion !== i.version) {
        if (s.lastSeenVersion && versionGt(i.version, s.lastSeenVersion)) {
          const notes = changelogFor(i.version);
          if (notes) setWhatsNew({ version: i.version, notes });
        }
        current = await api.setSettings({ ...s, lastSeenVersion: i.version });
      }
      setSettings(current);
      setRecommended(await fetchRecommended(current.offlineMode));
      if (!current.offlineMode && current.updateMode === "auto") {
        try {
          const u = await checkForUpdate();
          if (u) setUpdate(u);
        } catch {
          // No network or no release yet: stay quiet on automatic checks.
        }
      }
    })();
  }, []);

  const applyData = useCallback(
    (next: VaultData | null) => {
      dataRef.current = next;
      setData(next);
      if (next) void api.updateReminders(reminderEntries(next, todayISO()), lang).catch(() => {});
    },
    [lang],
  );

  const lock = useCallback(() => {
    void api.lock();
    applyData(null);
    setEditing(undefined);
    setPayoutEdit(null);
    void api.status().then(setVstatus);
  }, [applyData]);

  // Backend can lock too (tray menu, window hidden).
  useEffect(() => {
    const un = listen("vault-locked", () => {
      dataRef.current = null;
      setData(null);
      setEditing(undefined);
      setPayoutEdit(null);
    });
    return () => {
      void un.then((f) => f());
    };
  }, []);

  // ---- auto-lock on inactivity
  useEffect(() => {
    if (!data || !settings || settings.autoLockMinutes <= 0) return;
    let last = Date.now();
    const bump = () => (last = Date.now());
    const events = ["mousemove", "mousedown", "keydown", "wheel", "touchstart"];
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const timer = setInterval(() => {
      if (Date.now() - last > settings.autoLockMinutes * 60000) lock();
    }, 10000);
    return () => {
      clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, bump));
    };
  }, [data !== null, settings?.autoLockMinutes, lock]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- data mutations
  const updateData = useCallback(
    (fn: (d: VaultData) => VaultData) => {
      if (!dataRef.current) return;
      const next = fn(dataRef.current);
      applyData(next);
      api.save(next).catch((e) => toast(String(e)));
    },
    [applyData, toast],
  );

  const upsertPayout = useCallback(
    (p: Payout) => updateData((d) => ({ ...d, payouts: [...d.payouts.filter((x) => x.id !== p.id), p] })),
    [updateData],
  );

  const quickStatus = useCallback(
    (list: Occurrence[], status: Payout["status"]) =>
      updateData((d) => list.reduce((acc, o) => withStatus(acc, o, status), d)),
    [updateData],
  );

  const saveSettings = useCallback(
    async (s: Settings) => {
      const saved = await api.setSettings(s);
      setSettings(saved);
      if (saved.offlineMode !== settings?.offlineMode) setRecommended(await fetchRecommended(saved.offlineMode));
    },
    [settings?.offlineMode],
  );

  const store: Store | null = data && settings
    ? {
        data,
        settings,
        update: updateData,
        saveSettings,
        reloadSettings: async () => setSettings(await api.getSettings()),
        editPayout: (a) => setPayoutEdit({ network: a.network, dueDate: a.dueDate, existing: a.existing, status: a.status }),
        markRequested: (o) => quickStatus([o], "requested"),
        markManyRequested: (list) => quickStatus(list, "requested"),
        markSkipped: (o) => quickStatus([o], "skipped"),
        openImport: () => setImportOpen(true),
        undo: (o) => o.payout && updateData((d) => ({ ...d, payouts: d.payouts.filter((p) => p.id !== o.payout!.id) })),
        editNetwork: (n) => setEditing(n),
        showNetwork: (id) => {
          setSelectedId(id);
          setView("networks");
        },
        toast,
      }
    : null;

  const dialogs = (
    <>
      {update && <UpdateDialog update={update} onClose={() => setUpdate(null)} />}
      {whatsNew && <WhatsNewDialog version={whatsNew.version} notes={whatsNew.notes} onClose={() => setWhatsNew(null)} />}
      <Toast text={toastText} />
    </>
  );

  if (!settings) return <div className="boot" />;

  if (!store) {
    return (
      <I18nContext.Provider value={{ lang, t }}>
        <Unlock status={vstatus} onRefresh={() => void api.status().then(setVstatus)} onUnlocked={(json) => applyData(parseVault(json))} />
        {dialogs}
      </I18nContext.Provider>
    );
  }

  const nav: [View, string, () => React.ReactElement][] = [
    ["dashboard", t("navDashboard"), IconWallet],
    ["networks", t("navNetworks"), IconGrid],
    ["calendar", t("navCalendar"), IconCalendar],
  ];
  const activeNetworks = store.data.networks.filter((n) => !n.archived).length;

  return (
    <I18nContext.Provider value={{ lang, t }}>
      <StoreContext.Provider value={store}>
        <div className="app">
          <nav className="sidebar" aria-label="Main">
            <div className="logo">
              <Logo /> AffKeep
            </div>
            {nav.map(([v, label, Icon]) => (
              <button key={v} className={`nav-item ${view === v ? "active" : ""}`} onClick={() => setView(v)}>
                <Icon /> {label}
                {v === "networks" && <span className="nav-count">{activeNetworks}</span>}
              </button>
            ))}
            <button className="nav-item" onClick={() => setGenOpen(true)}>
              <IconKey /> {t("pwGenerator")}
            </button>
            {settings.showRecommended && <Recommended data={recommended} compact />}
            <div className="sidebar-bottom">
              <button className={`nav-item ${view === "settings" ? "active" : ""}`} onClick={() => setView("settings")}>
                <IconSettings /> {t("navSettings")}
              </button>
              <button className={`nav-item ${view === "about" ? "active" : ""}`} onClick={() => setView("about")}>
                <IconInfo /> {t("navAbout")}
              </button>
              {hasSupportOptions() && (
                <button
                  className="nav-item support-link"
                  onClick={() => {
                    setView("about");
                    setTimeout(() => document.getElementById("support")?.scrollIntoView({ behavior: "smooth" }), 50);
                  }}
                >
                  <IconHeart /> {t("supportNav")}
                </button>
              )}
              <button className="nav-item" onClick={lock}>
                <IconLock /> {t("lock")}
              </button>
              <p className="encrypted-note">{t("encryptedNote")}</p>
            </div>
          </nav>
          <main className="main">
            {view === "dashboard" && <Dashboard />}
            {view === "networks" && <Networks selectedId={selectedId} onSelect={setSelectedId} />}
            {view === "calendar" && <Calendar />}
            {view === "settings" && (
              <SettingsPage
                dataDir={info.dataDir}
                shortcutAvailable={info.shortcutAvailable}
                onUpdateFound={setUpdate}
                onVaultReplaced={(json) => {
                  applyData(parseVault(json));
                  setView("dashboard");
                }}
              />
            )}
            {view === "about" && <About version={info.version} recommended={recommended} />}
          </main>
        </div>
        {editing !== undefined && (
          <NetworkForm
            initial={editing}
            onClose={() => setEditing(undefined)}
            onSave={(n) => {
              updateData((d) => ({ ...d, networks: d.networks.some((x) => x.id === n.id) ? d.networks.map((x) => (x.id === n.id ? n : x)) : [...d.networks, n] }));
              setEditing(undefined);
              setSelectedId(n.id);
            }}
          />
        )}
        {payoutEdit && (
          <PayoutDialog
            network={payoutEdit.network}
            dueDate={payoutEdit.dueDate}
            existing={payoutEdit.existing}
            initialStatus={payoutEdit.status}
            onClose={() => setPayoutEdit(null)}
            onSave={(p) => {
              upsertPayout(p);
              setPayoutEdit(null);
            }}
            onDelete={(p) => {
              updateData((d) => ({ ...d, payouts: d.payouts.filter((x) => x.id !== p.id) }));
              setPayoutEdit(null);
            }}
          />
        )}
        {genOpen && <PasswordGenerator onClose={() => setGenOpen(false)} />}
        {importOpen && <ImportWizard onClose={() => setImportOpen(false)} />}
        {dialogs}
      </StoreContext.Provider>
    </I18nContext.Provider>
  );
}
