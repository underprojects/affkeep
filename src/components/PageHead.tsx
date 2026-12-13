import type { ReactNode } from "react";
import { useI18n } from "../lib/i18n";
import { useStore } from "../lib/store";
import { IconPlus } from "./icons";

/** Page title, subtitle and the "Add network" action, as in the mockup. */
export function PageHead(props: { title: string; subtitle?: string; children?: ReactNode; noAdd?: boolean }) {
  const { t } = useI18n();
  const store = useStore();
  return (
    <header className="page-head">
      <div>
        <h1>{props.title}</h1>
        {props.subtitle && <p>{props.subtitle}</p>}
      </div>
      {props.children}
      {!props.noAdd && (
        <button className="btn primary" onClick={() => store.editNetwork(null)}>
          <IconPlus /> {t("addNetwork")}
        </button>
      )}
    </header>
  );
}
