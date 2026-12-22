import { useState } from "react";
import { useTranslation } from "react-i18next";
import { postJson } from "../../api";
import { Button, Field, Notice } from "../ui";

// Shown once, before the first conversation. `onSaved` receives the details.
export default function DetailsForm({ profile, onSaved }) {
  const { t } = useTranslation();
  const [fullName, setFullName] = useState(profile.full_name || "");
  const [dateOfBirth, setDateOfBirth] = useState(profile.date_of_birth?.slice(0, 10) || "");
  const [sex, setSex] = useState(profile.sex || "");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setFailed(false);
    try {
      await postJson("/api/patient/profile", { fullName: fullName.trim(), dateOfBirth, sex });
    } catch {
      setFailed(true);
      setBusy(false);
      return;
    }
    onSaved({ full_name: fullName.trim(), date_of_birth: dateOfBirth, sex });
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
        <h1 className="text-3xl font-bold">{t("patient.detailsTitle")}</h1>
        <p className="mt-2 text-ink-muted">{t("patient.detailsSubtitle")}</p>

        <form onSubmit={onSubmit} className="mt-8 space-y-5">
          <Field label={t("patient.fullName")}>
            {(field) => (
              <input
                {...field}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                autoComplete="name"
                disabled={busy}
                className="control"
              />
            )}
          </Field>
          <Field label={t("patient.dateOfBirth")}>
            {(field) => (
              <input
                {...field}
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                max={new Date().toISOString().slice(0, 10)}
                required
                autoComplete="bday"
                disabled={busy}
                className="control"
              />
            )}
          </Field>
          <Field label={t("patient.sex")}>
            {(field) => (
              <select
                {...field}
                value={sex}
                onChange={(e) => setSex(e.target.value)}
                required
                disabled={busy}
                className="control"
              >
                <option value="" disabled>
                  {t("patient.selectSex")}
                </option>
                <option value="male">{t("common.sex.male")}</option>
                <option value="female">{t("common.sex.female")}</option>
                <option value="intersex">{t("common.sex.intersex")}</option>
                <option value="unknown">{t("common.sex.other")}</option>
                <option value="prefer_not_to_say">{t("common.sex.prefer_not_to_say")}</option>
              </select>
            )}
          </Field>
          {failed && <Notice>{t("errors.saveDetails")}</Notice>}
          <Button type="submit" busy={busy} className="w-full">
            {busy ? t("patient.starting") : t("patient.saveAndStart")}
          </Button>
        </form>
      </div>
    </div>
  );
}
