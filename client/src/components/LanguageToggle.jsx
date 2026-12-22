import { useTranslation } from "react-i18next";
import { auth } from "../auth";
import { saveLanguage } from "../api";
import { useFormat } from "../hooks/useFormat";

const LANGS = [
  { code: "en", name: "English" },
  { code: "es", name: "Español" },
];

export default function LanguageToggle() {
  const { t, i18n } = useTranslation();
  const { lang } = useFormat();

  function pick(code) {
    if (code === lang) return;
    i18n.changeLanguage(code);
    if (auth.isLoggedIn()) saveLanguage(code);
  }

  return (
    <div role="group" aria-label={t("nav.language")} className="flex">
      {LANGS.map(({ code, name }) => (
        <button
          key={code}
          type="button"
          lang={code}
          onClick={() => pick(code)}
          aria-pressed={lang === code}
          className={`min-h-11 rounded-md px-2 text-sm sm:px-2.5 ${
            lang === code
              ? "font-semibold text-ink underline decoration-2 underline-offset-8"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <span className="hidden sm:inline">{name}</span>
          <span className="sm:hidden" aria-label={name}>
            {code.toUpperCase()}
          </span>
        </button>
      ))}
    </div>
  );
}
