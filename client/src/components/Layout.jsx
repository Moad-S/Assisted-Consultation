import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { auth } from "../auth";
import LanguageToggle from "./LanguageToggle";
import Logo from "./Logo";

const NAV_ITEM =
  "inline-flex min-h-11 items-center rounded-md px-2 text-sm font-semibold text-ink-muted hover:bg-tint hover:text-ink sm:px-3";

// `app` fills the window and lets its panes scroll. Otherwise the page scrolls.
export default function Layout({ app = false, children }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const session = auth.isLoggedIn() ? auth.load() : null;

  function signOut() {
    auth.clear();
    navigate("/", { replace: true });
  }

  return (
    <div className={`flex flex-col ${app ? "h-dvh" : "min-h-dvh"}`}>
      <a
        href="#main"
        className="sr-only z-10 rounded-md bg-surface px-4 py-3 font-semibold text-action focus:not-sr-only focus:absolute focus:left-2 focus:top-2"
      >
        {t("nav.skip")}
      </a>

      <header className="shrink-0 border-b border-line bg-surface">
        <div
          className={`flex h-14 items-center justify-between gap-2 px-4 sm:px-6 ${app ? "" : "mx-auto max-w-6xl"}`}
        >
          <Link to="/" aria-label={t("nav.home")} className="shrink-0 rounded-sm">
            <Logo />
          </Link>

          <nav className="-mr-2 flex items-center gap-1 whitespace-nowrap sm:-mr-3">
            <LanguageToggle />
            {session ? (
              <>
                {app ? (
                  <span className="hidden max-w-64 truncate border-l border-line pl-4 pr-1 text-sm md:inline">
                    {session.user?.display_name || session.user?.email}
                  </span>
                ) : (
                  <Link to={`/${session.role}`} className={`${NAV_ITEM} max-sm:hidden`}>
                    {t(`nav.${session.role}Dashboard`)}
                  </Link>
                )}
                <button type="button" onClick={signOut} className={NAV_ITEM}>
                  {t("nav.signOut")}
                </button>
              </>
            ) : (
              <Link to="/login/patient" className={NAV_ITEM}>
                {t("nav.signIn")}
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main id="main" tabIndex={-1} className={`flex-1 outline-none ${app ? "min-h-0" : ""}`}>
        {children}
      </main>
    </div>
  );
}
