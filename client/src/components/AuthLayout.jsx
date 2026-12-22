import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { EyeIcon, EyeSlashIcon } from "@phosphor-icons/react";
import { auth } from "../auth";
import { Field, Notice, NoticeAction } from "./ui";

export default function AuthLayout({ role, title, children }) {
  const { t } = useTranslation();

  return (
    <div className="mx-auto grid max-w-6xl gap-x-20 gap-y-12 px-4 py-10 sm:px-6 sm:py-16 md:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <div>
        <h1 className="mb-6 text-3xl font-bold">{title}</h1>
        {children}
      </div>

      <aside className="self-start border-t border-line-strong pt-5 md:mt-[4.25rem]">
        <h2 className="text-lg font-bold">{t(`login.${role}AsideTitle`)}</h2>
        <ul className="mt-2 divide-y divide-line text-ink-muted">
          {t(`login.${role}Aside`, { returnObjects: true }).map((item) => (
            <li key={item} className="py-3">
              {item}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}

export function AlreadySignedIn({ returnTo }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const role = auth.role();

  return (
    <Notice
      tone="caution"
      className="mb-6"
      action={
        <div className="flex basis-full flex-wrap items-center gap-x-5 gap-y-1">
          <Link
            to={`/${role}`}
            className="rounded py-1 font-semibold underline underline-offset-4 hover:decoration-2"
          >
            {t(`nav.${role}Dashboard`)}
          </Link>
          <NoticeAction
            onClick={() => {
              auth.clear();
              navigate(returnTo, { replace: true });
            }}
          >
            {t("auth.useAnother")}
          </NoticeAction>
        </div>
      }
    >
      {t(role === "doctor" ? "auth.signedInAsDoctor" : "auth.signedInAsPatient")}
    </Notice>
  );
}

export function PasswordField({ hint, error, ...inputProps }) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeSlashIcon : EyeIcon;

  return (
    <Field label={t("common.password")} hint={hint} error={error}>
      {(field) => (
        <div className="relative">
          <input
            {...field}
            {...inputProps}
            type={visible ? "text" : "password"}
            required
            className="control pr-12"
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={t(visible ? "common.hidePassword" : "common.showPassword")}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md text-ink-muted hover:text-ink"
          >
            <Icon size={20} aria-hidden="true" />
          </button>
        </div>
      )}
    </Field>
  );
}
