import { useTranslation } from "react-i18next";
import { ArrowLeftIcon, WarningIcon } from "@phosphor-icons/react";
import { useFormat } from "../../hooks/useFormat";
import { hasAllergyWarning, toList } from "../../utils/profile";

// Small screens show the list or the record, not both
export function BackToList({ onClick, className }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-2 rounded text-sm font-semibold lg:hidden ${className}`}
    >
      <ArrowLeftIcon size={18} weight="bold" aria-hidden="true" />
      {t("doctor.allPatients")}
    </button>
  );
}

// Identity and allergies stay visible whichever tab is open.
export default function PatientBanner({ patient, onBack }) {
  const { t } = useTranslation();
  const format = useFormat();
  const allergies = toList(patient.profile?.data?.allergies);
  const facts = [
    format.age(patient.date_of_birth),
    patient.sex && format.sex(patient.sex),
    patient.date_of_birth && t("doctor.born", { date: format.birthDate(patient.date_of_birth) }),
  ].filter(Boolean);

  return (
    <header className="on-record shrink-0 bg-record px-4 py-4 text-white sm:px-6">
      <BackToList onClick={onBack} className="-mt-2 mb-1 text-record-muted hover:text-white" />

      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold wrap-anywhere">{patient.name}</h1>
          <ul className="mt-1 flex flex-wrap gap-x-5 text-record-muted">
            {facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        </div>

        <dl>
          <dt className="text-sm text-record-muted">{t("doctor.allergies")}</dt>
          <dd className="mt-1 flex flex-wrap gap-2">
            {allergies.length === 0 && <span className="font-semibold">{t("doctor.allergiesUnknown")}</span>}
            {allergies.length > 0 && !hasAllergyWarning(allergies) && (
              <span className="font-semibold">{allergies.join(", ")}</span>
            )}
            {hasAllergyWarning(allergies) &&
              allergies.map((allergy) => (
                <span
                  key={allergy}
                  className="inline-flex items-center gap-1.5 rounded bg-white px-2 py-0.5 font-semibold text-alert"
                >
                  <WarningIcon size={16} weight="fill" aria-hidden="true" className="shrink-0" />
                  {allergy}
                </span>
              ))}
          </dd>
        </dl>
      </div>
    </header>
  );
}
