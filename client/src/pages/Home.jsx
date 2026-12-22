import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { auth } from "../auth";
import { ButtonLink, Notice, TextLink } from "../components/ui";

export default function Home() {
  const { t } = useTranslation();
  const [apiDown, setApiDown] = useState(false);
  const role = auth.isLoggedIn() ? auth.role() : null;

  useEffect(() => {
    fetch("/api/hello")
      .then((res) => setApiDown(!res.ok))
      .catch(() => setApiDown(true));
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      {apiDown && <Notice className="mt-6">{t("home.apiDown")}</Notice>}

      <section className="grid gap-x-16 gap-y-10 py-12 sm:py-16 lg:grid-cols-[1.35fr_1fr] lg:py-20">
        <div>
          <h1 className="text-[2.25rem] leading-[1.1] font-bold tracking-[-0.015em] sm:text-5xl lg:text-[3.5rem]">
            {t("home.title")}
          </h1>
          <p className="mt-6 max-w-[56ch] text-lg text-ink-muted">{t("home.lede")}</p>
        </div>

        {role ? (
          <div className="self-end">
            <ButtonLink to={`/${role}`}>{t(`nav.${role}Dashboard`)}</ButtonLink>
          </div>
        ) : (
          <div className="self-end border-t border-line-strong">
            <RoleEntry role="patient" title={t("home.forPatients")} body={t("home.forPatientsBody")} primary />
            <RoleEntry role="doctor" title={t("home.forDoctors")} body={t("home.forDoctorsBody")} />
          </div>
        )}
      </section>

      <Example />

      <footer className="border-t border-line py-8 text-sm text-ink-muted">
        <p className="max-w-[72ch]">{t("home.footer")}</p>
      </footer>
    </div>
  );
}

function RoleEntry({ role, title, body, primary = false }) {
  const { t } = useTranslation();
  return (
    <div className="border-b border-line py-5">
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1 text-ink-muted">{body}</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <ButtonLink to={`/signup?role=${role}`} variant={primary ? "primary" : "secondary"}>
          {t("home.createAccount")}
        </ButtonLink>
        <TextLink to={`/login/${role}`} className="py-2.5" aria-label={`${t("home.signIn")}: ${title}`}>
          {t("home.signIn")}
        </TextLink>
      </div>
    </div>
  );
}

// One conversation, line by line: speech on white, the record on petrol.
function Example() {
  const { t } = useTranslation();
  const rows = t("home.example", { returnObjects: true });

  return (
    <section aria-labelledby="example-title" className="pb-16 lg:pb-24">
      <h2 id="example-title" className="text-2xl font-bold">
        {t("home.exampleTitle")}
      </h2>
      <p className="mt-1 text-ink-muted">{t("home.exampleNote")}</p>

      <div className="mt-6 overflow-hidden rounded-lg border border-line bg-surface">
        <div
          aria-hidden="true"
          className="hidden text-sm font-semibold md:grid md:grid-cols-[1fr_1.4fr_1.3fr]"
        >
          <p className="px-6 pt-5 pb-2 text-ink-muted">{t("home.asks")}</p>
          <p className="px-6 pt-5 pb-2 text-ink-muted">{t("home.answers")}</p>
          <p className="bg-record px-6 pt-5 pb-2 text-record-muted">{t("home.reads")}</p>
        </div>
        <ul>
          {rows.map((row) => (
            <li key={row.label} className="grid md:grid-cols-[1fr_1.4fr_1.3fr]">
              <p className="px-5 pt-5 text-ink-muted md:border-t md:border-line md:px-6 md:py-5">
                <span className="sr-only">{t("home.asks")}: </span>
                {row.ask}
              </p>
              <p className="px-5 pt-1 pb-5 text-lg md:border-t md:border-line md:px-6 md:py-5">
                <span className="sr-only">{t("home.answers")}: </span>
                {row.answer}
              </p>
              <div className="bg-record px-5 py-4 text-white md:border-t md:border-record-line md:px-6 md:py-5">
                <span className="sr-only">{t("home.reads")}: </span>
                <p className="text-sm text-record-muted">{row.label}</p>
                <p className="mt-0.5 font-semibold">{row.record}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
