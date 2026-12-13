import support from "../data/support.json";
import { useI18n } from "../lib/i18n";
import { CopyButton, ExtLink } from "./ui";

// Donation details are bundled in the app on purpose (not fetched remotely),
// so nobody can swap a wallet address without a signed release.
interface SupportData {
  githubSponsors: string;
  otherUrl: string;
  crypto: { coin: string; address: string }[];
}

const DATA = support as SupportData;

export function hasSupportOptions(): boolean {
  return !!DATA.githubSponsors || !!DATA.otherUrl || DATA.crypto.some((c) => c.address);
}

export function Support() {
  const { t } = useI18n();
  if (!hasSupportOptions()) return null;
  const wallets = DATA.crypto.filter((c) => c.address);
  return (
    <section className="card" id="support">
      <h2>♥ {t("supportTitle")}</h2>
      <p className="muted">{t("supportText")}</p>
      <div className="row">
        {DATA.githubSponsors && (
          <ExtLink className="btn" href={DATA.githubSponsors}>
            GitHub Sponsors
          </ExtLink>
        )}
        {DATA.otherUrl && (
          <ExtLink className="btn" href={DATA.otherUrl}>
            {t("supportOther")}
          </ExtLink>
        )}
      </div>
      {wallets.map((w) => (
        <div className="aff-link" key={w.coin}>
          <div className="aff-main">
            <strong>{w.coin}</strong>
            <code className="url">{w.address}</code>
          </div>
          <CopyButton text={w.address} small />
        </div>
      ))}
    </section>
  );
}
