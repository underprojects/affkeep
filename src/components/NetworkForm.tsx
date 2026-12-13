import { useState } from "react";
import { normalizeUrl, uid } from "../lib/api";
import { useI18n, WEEKDAYS } from "../lib/i18n";
import { todayISO } from "../lib/schedule";
import type { AffiliateLink, Network, Schedule } from "../lib/types";
import { estimateBits } from "../lib/password";
import { PasswordGenerator, StrengthMeter } from "./PasswordGenerator";
import { Field, Modal } from "./ui";

export function emptyNetwork(): Network {
  return {
    id: uid(),
    name: "",
    loginUrl: "",
    login: "",
    password: "",
    links: [],
    notes: "",
    holdDays: null,
    threshold: null,
    balance: null,
    balanceUpdatedAt: null,
    payoutPeriodDays: 14,
    currency: "USD",
    payoutMethods: "",
    requiresRequest: true,
    schedule: { kind: "monthly", days: [1] },
    startDate: todayISO(),
    archived: false,
    createdAt: todayISO(),
  };
}

const URL_PREFIX = "https://";

/** Pasting a full address into a field that holds only "https://" replaces the prefix instead of doubling it. */
function pasteUrl(v: string): string {
  const s = v.trim();
  const m = /^https?:\/\/(https?:\/\/.*)$/i.exec(s);
  return m ? m[1] : s;
}

function numOrNull(s: string): number | null {
  if (s.trim() === "") return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function NetworkForm(props: { initial: Network | null; onSave: (n: Network) => void; onClose: () => void }) {
  const { t, lang } = useI18n();
  const [n, setN] = useState<Network>(() => {
    const base = props.initial ?? emptyNetwork();
    return { ...base, loginUrl: base.loginUrl || URL_PREFIX, links: base.links.map((l) => ({ ...l, url: l.url || URL_PREFIX })) };
  });
  const [daysText, setDaysText] = useState(n.schedule.kind === "monthly" ? n.schedule.days.join(", ") : "1");
  const [hold, setHold] = useState(n.holdDays == null ? "" : String(n.holdDays));
  const [threshold, setThreshold] = useState(n.threshold == null ? "" : String(n.threshold));
  const [balance, setBalance] = useState(n.balance == null ? "" : String(n.balance));
  const [period, setPeriod] = useState(n.payoutPeriodDays == null ? "" : String(n.payoutPeriodDays));
  const [showPw, setShowPw] = useState(false);
  const [tried, setTried] = useState(false);
  const [gen, setGen] = useState(false);

  const set = <K extends keyof Network>(k: K, v: Network[K]) => setN((x) => ({ ...x, [k]: v }));
  const setSchedule = (s: Schedule) => set("schedule", s);
  const setLink = (i: number, patch: Partial<AffiliateLink>) =>
    set(
      "links",
      n.links.map((l, j) => (i === j ? { ...l, ...patch } : l)),
    );

  const nameErr = !n.name.trim() ? t("required") : null;
  const loginUrlErr = tried && normalizeUrl(n.loginUrl) === null ? t("badUrl") : null;
  const linkErrs = n.links.map((l) => (tried && normalizeUrl(l.url) === null ? t("badUrl") : null));
  const urlsOk = normalizeUrl(n.loginUrl) !== null && n.links.every((l) => normalizeUrl(l.url) !== null);
  const valid = !nameErr && urlsOk;

  const save = () => {
    setTried(true);
    if (!valid) return;
    let schedule = n.schedule;
    if (schedule.kind === "monthly") {
      const days = daysText
        .split(/[,\s;]+/)
        .map((x) => parseInt(x, 10))
        .filter((x) => x >= 1 && x <= 31);
      schedule = { kind: "monthly", days: days.length ? days : [1] };
    }
    props.onSave({
      ...n,
      name: n.name.trim(),
      loginUrl: normalizeUrl(n.loginUrl) ?? "",
      holdDays: numOrNull(hold),
      threshold: numOrNull(threshold),
      balance: numOrNull(balance),
      payoutPeriodDays: numOrNull(period) == null ? null : Math.round(numOrNull(period)!),
      balanceUpdatedAt: numOrNull(balance) === n.balance ? n.balanceUpdatedAt : numOrNull(balance) == null ? null : todayISO(),
      currency: n.currency.trim().toUpperCase() || "USD",
      schedule,
      links: n.links
        .map((l) => ({ ...l, url: normalizeUrl(l.url) ?? "" }))
        .filter((l) => l.url || l.label.trim()),
    });
  };

  return (
    <Modal title={props.initial ? t("editNetwork") : t("newNetwork")} onClose={props.onClose} wide>
      <div className="form-grid">
        <Field label={t("name")} error={tried ? nameErr : null}>
          <input value={n.name} onChange={(e) => set("name", e.target.value)} autoFocus />
        </Field>
        <Field label={t("loginUrl")} error={loginUrlErr}>
          <input value={n.loginUrl} inputMode="url" spellCheck={false} onChange={(e) => set("loginUrl", pasteUrl(e.target.value))} />
        </Field>
        <Field label={t("login")}>
          <input value={n.login} autoComplete="off" onChange={(e) => set("login", e.target.value)} />
        </Field>
        <Field label={t("password")}>
          <div className="input-row">
            <input type={showPw ? "text" : "password"} autoComplete="new-password" value={n.password} onChange={(e) => set("password", e.target.value)} />
            <button type="button" className="btn small" onClick={() => setShowPw(!showPw)}>
              {showPw ? t("hide") : t("show")}
            </button>
            <button type="button" className="btn small" onClick={() => setGen(true)}>
              🎲 {t("pwGenerate")}
            </button>
          </div>
          {n.password && <StrengthMeter bits={estimateBits(n.password)} />}
        </Field>
      </div>

      <h3>{t("myLinks")}</h3>
      {n.links.map((l, i) => (
        <div className="link-edit" key={l.id}>
          <input placeholder={t("linkLabel")} value={l.label} onChange={(e) => setLink(i, { label: e.target.value })} />
          <input
            placeholder={t("linkUrl")}
            className={linkErrs[i] ? "invalid" : ""}
            value={l.url}
            inputMode="url"
            spellCheck={false}
            onChange={(e) => setLink(i, { url: pasteUrl(e.target.value) })}
          />
          <input placeholder={t("linkNote")} value={l.note} onChange={(e) => setLink(i, { note: e.target.value })} />
          <button type="button" className="btn small ghost" onClick={() => set("links", n.links.filter((_, j) => j !== i))}>
            {t("remove")}
          </button>
        </div>
      ))}
      <button type="button" className="btn small" onClick={() => set("links", [...n.links, { id: uid(), label: "", url: URL_PREFIX, note: "" }])}>
        + {t("addLink")}
      </button>

      <h3>{t("schedule")}</h3>
      <label className="check">
        <input type="checkbox" checked={n.requiresRequest} onChange={(e) => set("requiresRequest", e.target.checked)} />
        <span>
          {t("requiresRequest")} <span className="muted small">{t("requiresRequestHint")}</span>
        </span>
      </label>
      <div className="form-grid">
        <Field label={t("schedule")}>
          <select
            value={n.schedule.kind}
            onChange={(e) => {
              const k = e.target.value as Schedule["kind"];
              if (k === "monthly") setSchedule({ kind: "monthly", days: [1] });
              if (k === "weekly") setSchedule({ kind: "weekly", weekday: 1, everyWeeks: 1 });
              if (k === "interval") setSchedule({ kind: "interval", everyDays: 14 });
              if (k === "none") setSchedule({ kind: "none" });
            }}
          >
            <option value="monthly">{t("schMonthly")}</option>
            <option value="weekly">{t("schWeekly")}</option>
            <option value="interval">{t("schInterval")}</option>
            <option value="none">{t("schNone")}</option>
          </select>
        </Field>
        {n.schedule.kind === "monthly" && (
          <Field label={t("schMonthly")} hint={t("schMonthlyHint")}>
            <input value={daysText} onChange={(e) => setDaysText(e.target.value)} />
          </Field>
        )}
        {n.schedule.kind === "weekly" && (
          <>
            <Field label={t("weekday")}>
              <select value={n.schedule.weekday} onChange={(e) => setSchedule({ ...(n.schedule as { kind: "weekly"; weekday: number; everyWeeks: number }), weekday: Number(e.target.value) })}>
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <option key={d} value={d}>
                    {WEEKDAYS[lang][d]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("everyWeeks")}>
              <input
                type="number"
                min={1}
                max={8}
                value={n.schedule.everyWeeks}
                onChange={(e) => setSchedule({ ...(n.schedule as { kind: "weekly"; weekday: number; everyWeeks: number }), everyWeeks: Math.max(1, Number(e.target.value) || 1) })}
              />
            </Field>
          </>
        )}
        {n.schedule.kind === "interval" && (
          <Field label={t("everyDays")}>
            <input
              type="number"
              min={1}
              max={365}
              value={n.schedule.everyDays}
              onChange={(e) => setSchedule({ kind: "interval", everyDays: Math.max(1, Number(e.target.value) || 1) })}
            />
          </Field>
        )}
        {n.schedule.kind !== "none" && (
          <Field label={t("startDate")}>
            <input type="date" value={n.startDate} onChange={(e) => set("startDate", e.target.value || todayISO())} />
          </Field>
        )}
        <Field label={t("holdDays")}>
          <input inputMode="numeric" value={hold} onChange={(e) => setHold(e.target.value)} />
        </Field>
        <Field label={t("threshold")}>
          <input inputMode="decimal" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
        </Field>
        <Field label={t("payoutPeriod")} hint={t("payoutPeriodHint")}>
          <input inputMode="numeric" value={period} onChange={(e) => setPeriod(e.target.value)} />
        </Field>
        <Field label={t("balance")} hint={t("balanceHint")}>
          <input inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} />
        </Field>
        <Field label={t("currency")}>
          <input value={n.currency} maxLength={5} onChange={(e) => set("currency", e.target.value)} />
        </Field>
        <Field label={t("payoutMethods")}>
          <input value={n.payoutMethods} placeholder={t("payoutMethodsPh")} onChange={(e) => set("payoutMethods", e.target.value)} />
        </Field>
      </div>
      <Field label={t("notes")}>
        <textarea rows={3} value={n.notes} onChange={(e) => set("notes", e.target.value)} />
      </Field>

      {gen && (
        <PasswordGenerator
          onClose={() => setGen(false)}
          onUse={(pw) => {
            set("password", pw);
            setShowPw(true);
            setGen(false);
          }}
        />
      )}
      <div className="modal-actions">
        <span className="spacer" />
        <button className="btn" onClick={props.onClose}>
          {t("cancel")}
        </button>
        <button className="btn primary" onClick={save}>
          {t("save")}
        </button>
      </div>
    </Modal>
  );
}
