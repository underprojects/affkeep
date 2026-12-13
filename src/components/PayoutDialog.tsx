import { useState } from "react";
import { uid } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { todayISO } from "../lib/schedule";
import type { Network, Payout, PayoutStatus } from "../lib/types";
import { Field, Modal } from "./ui";

/** Create or edit a payout record. */
export function PayoutDialog(props: {
  network: Network;
  dueDate: string | null;
  existing: Payout | null;
  initialStatus: PayoutStatus;
  onSave: (p: Payout) => void;
  onDelete?: (p: Payout) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const ex = props.existing;
  const [status, setStatus] = useState<PayoutStatus>(props.initialStatus);
  const [amount, setAmount] = useState(ex?.amount != null ? String(ex.amount) : "");
  const [currency, setCurrency] = useState(ex?.currency || props.network.currency || "USD");
  const [date, setDate] = useState(
    (props.initialStatus === "received" ? ex?.receivedAt : ex?.requestedAt)?.slice(0, 10) || todayISO(),
  );
  const [note, setNote] = useState(ex?.note ?? "");

  const save = () => {
    const amt = amount.trim() === "" ? null : Number(amount.replace(",", "."));
    const p: Payout = {
      id: ex?.id ?? uid(),
      networkId: props.network.id,
      dueDate: props.dueDate,
      status,
      amount: amt != null && Number.isFinite(amt) ? amt : null,
      currency: currency.trim().toUpperCase() || "USD",
      requestedAt: status === "requested" ? date : ex?.requestedAt ?? null,
      receivedAt: status === "received" ? date : null,
      note,
    };
    props.onSave(p);
  };

  return (
    <Modal title={`${props.network.name}${props.dueDate ? " · " + props.dueDate : ""}`} onClose={props.onClose}>
      <div className="form-grid">
        <Field label={t("status")}>
          <select value={status} onChange={(e) => setStatus(e.target.value as PayoutStatus)}>
            <option value="requested">{t("stRequested")}</option>
            <option value="received">{t("stReceived")}</option>
            <option value="skipped">{t("stSkipped")}</option>
          </select>
        </Field>
        <Field label={t("date")}>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label={t("amount")}>
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
        </Field>
        <Field label={t("currency")}>
          <input value={currency} maxLength={5} onChange={(e) => setCurrency(e.target.value)} />
        </Field>
      </div>
      <Field label={t("note")}>
        <input value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="modal-actions">
        {ex && props.onDelete && (
          <button className="btn danger" onClick={() => props.onDelete!(ex)}>
            {t("delete")}
          </button>
        )}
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
