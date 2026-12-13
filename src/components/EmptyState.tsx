import { useI18n } from "../lib/i18n";
import { useStore } from "../lib/store";
import { IconGrid, IconPlus, IconUpload } from "./icons";

/** Centered "no networks yet" block with the two ways to start. */
export function EmptyNetworks() {
  const { t } = useI18n();
  const store = useStore();
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <IconGrid />
      </div>
      <p>{t("noNetworks")}</p>
      <div className="row center">
        <button className="btn primary" onClick={() => store.editNetwork(null)}>
          <IconPlus /> {t("addNetwork")}
        </button>
        <button className="btn" onClick={store.openImport}>
          <IconUpload /> {t("importNav")}
        </button>
      </div>
    </div>
  );
}
