import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { auth } from "../auth";
import { saveLanguage } from "../api";
import { useFormat } from "../hooks/useFormat";
import AuthLayout, { AlreadySignedIn, PasswordField } from "../components/AuthLayout";
import { Button, Field, Notice, TextLink } from "../components/ui";

const ROLES = ["patient", "doctor"];

export default function Login() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { lang } = useFormat();
  const { who } = useParams();
  const role = who === "doctor" ? "doctor" : "patient";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const already = auth.isLoggedIn();

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, role }),
      });
      if (!res.ok) {
        setError(res.status === 401 ? "errors.loginInvalid" : "errors.loginFailed");
        return;
      }
      auth.save(await res.json());
      await saveLanguage(lang);
      navigate(`/${role}`, { replace: true });
    } catch {
      setError("errors.loginFailed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout role={role} title={t("login.title")}>
      {already && <AlreadySignedIn returnTo={`/login/${role}`} />}

      <nav
        aria-label={t("login.as")}
        className="mb-6 grid grid-cols-2 rounded-md border border-line-strong bg-surface p-1"
      >
        {ROLES.map((r) => (
          <Link
            key={r}
            to={`/login/${r}`}
            replace
            aria-current={role === r ? "page" : undefined}
            onClick={() => setError(null)}
            className={`flex min-h-10 items-center justify-center rounded font-semibold ${
              role === r ? "bg-tint text-record" : "text-ink-muted hover:text-ink"
            }`}
          >
            {t(`common.roles.${r}`)}
          </Link>
        ))}
      </nav>

      <form onSubmit={onSubmit} className="space-y-5">
        <Field label={t("common.email")}>
          {(field) => (
            <input
              {...field}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="username"
              disabled={busy || already}
              className="control"
            />
          )}
        </Field>
        <PasswordField
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          disabled={busy || already}
        />
        {error && <Notice>{t(error)}</Notice>}
        <Button type="submit" busy={busy} disabled={already} className="w-full">
          {busy ? t("login.signingIn") : t("login.signIn")}
        </Button>
      </form>

      <p className="mt-6 text-ink-muted">
        {t("login.noAccount")} <TextLink to={`/signup?role=${role}`}>{t("login.createOne")}</TextLink>
      </p>
    </AuthLayout>
  );
}
