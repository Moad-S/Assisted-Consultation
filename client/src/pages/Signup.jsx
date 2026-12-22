import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { auth } from "../auth";
import { useFormat } from "../hooks/useFormat";
import AuthLayout, { AlreadySignedIn, PasswordField } from "../components/AuthLayout";
import { Button, Field, Notice, TextLink } from "../components/ui";

const ROLES = ["patient", "doctor"];
const MIN_PASSWORD = 6;

export default function Signup() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { lang } = useFormat();
  const [params, setParams] = useSearchParams();
  const role = params.get("role") === "doctor" ? "doctor" : "patient";

  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [checkPassword, setCheckPassword] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const already = auth.isLoggedIn();
  const tooShort = password.length < MIN_PASSWORD;

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    if (tooShort) {
      setCheckPassword(true);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          role,
          displayName: displayName.trim() || null,
          language: lang,
        }),
      });
      if (!res.ok) {
        setError(res.status === 409 ? "errors.emailTaken" : "errors.signupFailed");
        return;
      }
      auth.save(await res.json());
      navigate(`/${role}`, { replace: true });
    } catch {
      setError("errors.signupFailed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout role={role} title={t("signup.title")}>
      {already && <AlreadySignedIn returnTo={`/signup?role=${role}`} />}

      <form onSubmit={onSubmit} className="space-y-5">
        <fieldset disabled={busy || already}>
          <legend className="mb-1.5 font-semibold">{t("signup.iAmA")}</legend>
          <div className="grid grid-cols-2 gap-3">
            {ROLES.map((r) => (
              <label
                key={r}
                className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md border border-line-strong bg-surface px-3 has-checked:border-action has-checked:bg-tint has-checked:font-semibold has-disabled:cursor-not-allowed"
              >
                <input
                  type="radio"
                  name="role"
                  value={r}
                  checked={role === r}
                  onChange={() => setParams({ role: r }, { replace: true })}
                  className="size-4 accent-action"
                />
                {t(`common.roles.${r}`)}
              </label>
            ))}
          </div>
        </fieldset>

        <Field label={t("signup.displayName")} optional={t("common.optional")}>
          {(field) => (
            <input
              {...field}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              autoComplete="name"
              disabled={busy || already}
              className="control"
            />
          )}
        </Field>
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
          autoComplete="new-password"
          disabled={busy || already}
          hint={checkPassword && tooShort ? undefined : t("signup.passwordMin")}
          error={checkPassword && tooShort ? t("signup.passwordMin") : undefined}
        />
        {error && <Notice>{t(error)}</Notice>}
        <Button type="submit" busy={busy} disabled={already} className="w-full">
          {busy ? t("signup.creating") : t("signup.createAccount")}
        </Button>
      </form>

      <p className="mt-6 text-ink-muted">
        {t("signup.haveAccount")} <TextLink to={`/login/${role}`}>{t("signup.signIn")}</TextLink>
      </p>
    </AuthLayout>
  );
}
