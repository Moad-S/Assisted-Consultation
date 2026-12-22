import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { findLanguage } from "../i18n/languages";

const SEX_KEYS = ["male", "female", "intersex", "other", "prefer_not_to_say"];

// Birth dates have no time or time zone, so they are read as UTC calendar days
function ageFrom(birthDate) {
  const born = new Date(birthDate);
  if (Number.isNaN(born.getTime())) return null;
  const now = new Date();
  const hadBirthday =
    now.getMonth() > born.getUTCMonth() ||
    (now.getMonth() === born.getUTCMonth() && now.getDate() >= born.getUTCDate());
  return now.getFullYear() - born.getUTCFullYear() - (hadBirthday ? 0 : 1);
}

export function useFormat() {
  const { t, i18n } = useTranslation();
  const { code: lang, locale } = findLanguage(i18n.resolvedLanguage);

  return useMemo(() => {
    const format = (value, options) => {
      const date = new Date(value);
      return value && !Number.isNaN(date.getTime())
        ? new Intl.DateTimeFormat(locale, options).format(date)
        : "";
    };

    return {
      lang,
      date: (v) => format(v, { day: "numeric", month: "short", year: "numeric" }),
      day: (v) => format(v, { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
      time: (v) => format(v, { hour: "2-digit", minute: "2-digit" }),
      dateTime: (v) =>
        format(v, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }),
      birthDate: (v) =>
        format(v, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }),
      age: (v) => {
        const age = v ? ageFrom(v) : null;
        return age === null || age < 0 ? "" : t("common.years", { count: age });
      },
      sex: (v) => {
        let key = String(v || "").trim().toLowerCase();
        if (key === "unknown") key = "other"; // the details form saves "Other" as "unknown"
        return SEX_KEYS.includes(key) ? t(`common.sex.${key}`) : String(v || "");
      },
    };
  }, [lang, locale, t]);
}
