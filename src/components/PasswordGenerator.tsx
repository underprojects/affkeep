import { useEffect, useState } from "react";
import { useI18n } from "../lib/i18n";
import {
  DEFAULT_PASSWORD_OPTIONS,
  entropyBits,
  generatePassword,
  MAX_LENGTH,
  MIN_LENGTH,
  strengthOf,
  type PasswordOptions,
  type Strength,
} from "../lib/password";
import { CopyButton, Modal } from "./ui";

export function StrengthMeter({ bits }: { bits: number }) {
  const { t } = useI18n();
  const s: Strength = strengthOf(bits);
  const label = { weak: t("pwWeak"), fair: t("pwFair"), strong: t("pwStrong"), excellent: t("pwExcellent") }[s];
  return (
    <div className={`strength strength-${s}`}>
      <div className="strength-bar">
        <span style={{ width: `${Math.min(100, (bits / 128) * 100)}%` }} />
      </div>
      <span className="small">
        {label} · {bits} {t("bits")}
      </span>
    </div>
  );
}

/** Strong password generator. `onUse` puts the password into the form. */
export function PasswordGenerator(props: { onUse?: (pw: string) => void; onClose: () => void }) {
  const { t } = useI18n();
  const [o, setO] = useState<PasswordOptions>(DEFAULT_PASSWORD_OPTIONS);
  const [pw, setPw] = useState(() => generatePassword(DEFAULT_PASSWORD_OPTIONS));
  useEffect(() => setPw(generatePassword(o)), [o]);
  const toggle = (k: "lower" | "upper" | "digits" | "symbols" | "avoidAmbiguous") => setO({ ...o, [k]: !o[k] });

  return (
    <Modal title={t("pwGenerator")} onClose={props.onClose}>
      <div className="gen-output">
        <code>{pw}</code>
      </div>
      <StrengthMeter bits={entropyBits(o)} />
      <label className="field">
        <span className="field-label">
          {t("pwLength")}: <strong>{o.length}</strong>
        </span>
        <input type="range" min={MIN_LENGTH} max={64} value={Math.min(o.length, 64)} onChange={(e) => setO({ ...o, length: Number(e.target.value) })} />
      </label>
      <div className="gen-options">
        <label className="check">
          <input type="checkbox" checked={o.upper} onChange={() => toggle("upper")} /> A–Z
        </label>
        <label className="check">
          <input type="checkbox" checked={o.lower} onChange={() => toggle("lower")} /> a–z
        </label>
        <label className="check">
          <input type="checkbox" checked={o.digits} onChange={() => toggle("digits")} /> 0–9
        </label>
        <label className="check">
          <input type="checkbox" checked={o.symbols} onChange={() => toggle("symbols")} /> !@#$%
        </label>
        <label className="check">
          <input type="checkbox" checked={o.avoidAmbiguous} onChange={() => toggle("avoidAmbiguous")} /> {t("pwAvoidAmbiguous")}
        </label>
      </div>
      <p className="muted small">{t("pwGeneratorHint", { max: MAX_LENGTH })}</p>
      <div className="modal-actions">
        <button className="btn" onClick={() => setPw(generatePassword(o))}>
          ↻ {t("pwRegenerate")}
        </button>
        <CopyButton text={pw} secret />
        <span className="spacer" />
        {props.onUse && (
          <button className="btn primary" onClick={() => props.onUse!(pw)}>
            {t("pwUse")}
          </button>
        )}
      </div>
    </Modal>
  );
}
