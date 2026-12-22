import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useFormat } from "../../hooks/useFormat";
import { EmptyState, Notice, NoticeAction, Skeleton } from "../ui";

// Ignore case and accents, so "maria" finds "María"
const fold = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export default function PatientList({ patients, selectedId, onSelect }) {
  const { t } = useTranslation();
  const format = useFormat();
  const [query, setQuery] = useState("");

  const all = patients.data || [];
  const needle = fold(query.trim());
  const shown = all.filter((p) => fold(p.name).includes(needle) || fold(p.email).includes(needle));

  return (
    <>
      <div className="p-4">
        <h2 className="text-lg font-bold">{t("doctor.patients")}</h2>
        <label className="relative mt-3 block">
          <span className="sr-only">{t("doctor.searchPatients")}</span>
          <MagnifyingGlassIcon
            size={18}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("doctor.searchPatients")}
            className="control pl-9.5"
          />
        </label>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pb-4">
        {patients.failed && (
          <Notice
            className="mx-4"
            action={<NoticeAction onClick={patients.reload}>{t("common.tryAgain")}</NoticeAction>}
          >
            {t("errors.loadPatients")}
          </Notice>
        )}
        {patients.loading && (
          <div className="px-4">
            <Skeleton label={t("doctor.loadingPatients")} lines={6} />
          </div>
        )}
        {patients.data && all.length === 0 && (
          <div className="px-4">
            <EmptyState title={t("doctor.noPatients")}>{t("doctor.noPatientsBody")}</EmptyState>
          </div>
        )}
        {all.length > 0 && shown.length === 0 && (
          <p className="px-4 py-3 text-ink-muted">{t("doctor.noMatches", { query: query.trim() })}</p>
        )}
        <ul>
          {shown.map((p) => {
            const selected = p.user_id === selectedId;
            const facts = [format.age(p.date_of_birth), p.sex && format.sex(p.sex)].filter(Boolean);
            return (
              <li key={p.user_id}>
                <button
                  type="button"
                  onClick={() => onSelect(p.user_id)}
                  aria-current={selected || undefined}
                  className={`w-full border-l-4 py-3 pr-4 pl-3 text-left focus-visible:-outline-offset-2 ${
                    selected ? "border-record bg-tint" : "border-transparent hover:bg-ground"
                  }`}
                >
                  <span className="block truncate font-semibold">{p.name}</span>
                  {(facts.length > 0 || p.name !== p.email) && (
                    <span className="block truncate text-sm text-ink-muted">
                      {facts.length > 0 ? facts.join(", ") : p.email}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
