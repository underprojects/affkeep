import { useI18n } from "../lib/i18n";
import type { RecommendedData } from "../lib/links";
import { openExternal } from "./ui";

/** "Recommended tools": partner links, clearly marked as such. */
export function Recommended(props: { data: RecommendedData; compact?: boolean }) {
  const { t, lang } = useI18n();
  if (props.data.items.length === 0) return null;
  return (
    <section className={props.compact ? "recommended compact" : "card recommended"}>
      <h3>{t("recommended")}</h3>
      {props.data.items.map((it) => (
        <button key={it.id} className="rec-item" onClick={() => openExternal(it.url)} title={it.url}>
          <span className="rec-title">
            {it.title} <span className="badge tiny">{t("partnerBadge")}</span>
          </span>
          {!props.compact && <span className="rec-desc">{it.description[lang] ?? it.description.en ?? ""}</span>}
        </button>
      ))}
      {props.compact ? <div className="rec-note">{t("partnerNote")}</div> : <p className="muted small">{t("recommendedNote")}</p>}
    </section>
  );
}
