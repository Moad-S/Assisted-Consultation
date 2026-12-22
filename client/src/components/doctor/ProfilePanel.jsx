import { useTranslation } from "react-i18next";
import { useFormat } from "../../hooks/useFormat";
import { toList } from "../../utils/profile";

const SUBSTANCES = ["smoking", "alcohol", "drugs"];

// Allergies are in the banner, which is always visible
const LIST_ROWS = [
  ["medications", "medications"],
  ["doctorRx", "doctor_prescriptions"],
  ["chronic", "chronic_conditions"],
  ["pastSurgical", "past_surgical_history"],
  ["familyHistory", "family_history"],
  ["socialHistory", "social_history"],
  ["otherNotes", "other_notes"],
];

export default function ProfilePanel({ patient, numbers }) {
  const { t } = useTranslation();
  const format = useFormat();

  const record = patient.profile || {};
  const data = record.data && typeof record.data === "object" ? record.data : null;

  return (
    <div className="space-y-6">
      {data ? <Findings data={data} /> : <p className="text-ink-muted">{t("doctor.noProfile")}</p>}

      <section className="border-t border-line pt-4 text-sm text-ink-muted">
        <h3 className="font-semibold text-ink">{t("doctor.account")}</h3>
        <p className="mt-1 wrap-anywhere">{patient.email}</p>
        <p>{t("doctor.registered", { date: format.date(patient.created_at) })}</p>
        {record.updated_at && (
          <p className="mt-3">
            {numbers.has(record.source_session_id)
              ? t("doctor.updatedFrom", {
                  date: format.date(record.updated_at),
                  n: numbers.get(record.source_session_id),
                })
              : t("doctor.updated", { date: format.date(record.updated_at) })}
          </p>
        )}
      </section>
    </div>
  );
}

function Findings({ data }) {
  const { t } = useTranslation();
  const label = (key) => t(`doctor.profileRows.${key}`);

  const lists = LIST_ROWS.map(([key, field]) => ({ key, items: toList(data[field]) }));
  const substances = SUBSTANCES.filter((s) => data.substance_use?.[s]);
  const fromChat = [
    ["age", data.age],
    ["sexFromChat", data.sex],
  ].filter(([, value]) => value !== null && value !== undefined && value !== "");

  // Gaps are listed too: "nobody asked" and "nothing to report" are different
  const missing = [
    ...lists.filter((row) => row.items.length === 0).map((row) => label(row.key)),
    ...(substances.length === 0 ? [label("substanceUse")] : []),
  ];

  const substanceValue = (value) =>
    t(`doctor.substanceLabels.values.${String(value).trim().toLowerCase()}`, {
      defaultValue: String(value),
    });

  return (
    <>
      {lists
        .filter((row) => row.items.length > 0)
        .map((row) => (
          <section key={row.key}>
            <h3 className="text-sm text-ink-muted">{label(row.key)}</h3>
            <ul className="mt-1 space-y-1">
              {row.items.map((item) => (
                <li
                  key={item}
                  className={`wrap-anywhere ${row.items.length > 1 || item.length < 60 ? "font-semibold" : ""}`}
                >
                  {item}
                </li>
              ))}
            </ul>
          </section>
        ))}

      {substances.length > 0 && (
        <section>
          <h3 className="text-sm text-ink-muted">{label("substanceUse")}</h3>
          <dl className="mt-1 space-y-1">
            {substances.map((s) => (
              <div key={s} className="flex justify-between gap-4">
                <dt>{t(`doctor.substanceLabels.${s}`)}</dt>
                <dd className="font-semibold">{substanceValue(data.substance_use[s])}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {fromChat.map(([key, value]) => (
        <section key={key}>
          <h3 className="text-sm text-ink-muted">{label(key)}</h3>
          <p className="mt-1 font-semibold">{String(value)}</p>
        </section>
      ))}

      {missing.length > 0 && (
        <section>
          <h3 className="text-sm text-ink-muted">{t("doctor.notDocumented")}</h3>
          <ul className="mt-1 space-y-1 text-ink-muted">
            {missing.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
