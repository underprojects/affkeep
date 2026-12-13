import { useI18n } from "../lib/i18n";
import type { RecommendedData } from "../lib/links";
import { changelogFor } from "../lib/changelog";
import { ExtLink } from "./ui";
import { Recommended } from "./Recommended";
import { Notes } from "./UpdateDialog";
import { Support } from "./Support";

export const REPO_URL = "https://github.com/underprojects/affkeep";

export function About(props: { version: string; recommended: RecommendedData }) {
  const { t } = useI18n();
  const notes = changelogFor(props.version);
  return (
    <div className="page narrow">
      <h1>AffKeep</h1>
      <section className="card">
        <p>{t("aboutText")}</p>
        <p>
          {t("version")}: <strong>{props.version}</strong>
        </p>
        <p>
          <ExtLink href={REPO_URL}>{t("sourceCode")}: github.com/underprojects/affkeep</ExtLink>
        </p>
        <p>
          <ExtLink href={`${REPO_URL}/blob/main/docs/USER_GUIDE.md`}>{t("userGuide")}</ExtLink>
        </p>
        <p className="muted">{t("license")}</p>
        <p>
          {t("madeBy")}. <ExtLink href={props.recommended.about.siteUrl}>{t("visitSite")}</ExtLink>
        </p>
      </section>
      <Support />
      {notes && (
        <section className="card">
          <h2>{t("whatsNew")}</h2>
          <Notes text={notes} />
        </section>
      )}
      <Recommended data={props.recommended} />
    </div>
  );
}
