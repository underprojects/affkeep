import { PageHead } from "./PageHead";
import { useI18n } from "../lib/i18n";
import type { RecommendedData } from "../lib/links";
import { changelogFor } from "../lib/changelog";
import { ExtLink } from "./ui";
import { Recommended } from "./Recommended";
import { Notes } from "./UpdateDialog";
import { Support } from "./Support";

export const REPO_URL = "https://github.com/underprojects/affkeep";

export function About(props: { version: string; recommended: RecommendedData }) {
  const { t, lang } = useI18n();
  const notes = changelogFor(props.version);
  return (
    <div className="page narrow">
      <PageHead title="AffKeep" subtitle={`v${props.version} · ${t("aboutSubtitle")}`} noAdd />
      <section className="card">
        <p>{t("aboutText")}</p>
        <p>
          {t("officialSite")}:{" "}
          <ExtLink href={props.recommended.about.officialSite}>
            <strong>{props.recommended.about.officialSite.replace(/^https:\/\//, "")}</strong>
          </ExtLink>
        </p>
        <p>
          {t("version")}: <strong>{props.version}</strong>
        </p>
        <p>
          <ExtLink href={REPO_URL}>{t("sourceCode")}: github.com/underprojects/affkeep</ExtLink>
        </p>
        <p>
          <ExtLink href={`${REPO_URL}/blob/main/docs/USER_GUIDE${lang === "en" ? "" : "." + lang}.md`}>{t("userGuide")}</ExtLink>
        </p>
        <p className="muted">{t("license")}</p>
      </section>
      <section className="card">
        <h2>{t("findPrograms")}</h2>
        <p className="muted">{t("findProgramsHint")}</p>
        <ExtLink className="btn primary" href={props.recommended.about.programsUrl}>
          ↗ {t("findPrograms")}
        </ExtLink>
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
