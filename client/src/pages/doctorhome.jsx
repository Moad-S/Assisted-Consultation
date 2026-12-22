import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useResource } from "../hooks/useResource";
import PatientList from "../components/doctor/PatientList";
import PatientRecord from "../components/doctor/PatientRecord";
import { EmptyState } from "../components/ui";

export default function DoctorHome() {
  const { t } = useTranslation();
  const patients = useResource("/api/doctor/patients");

  // The selection is in the URL, so Back works and a reload keeps your place
  const [params, setParams] = useSearchParams();
  const patientId = Number(params.get("patient")) || null;
  const sessionId = Number(params.get("session")) || null;

  // Unsaved notes by conversation id
  const [drafts, setDrafts] = useState({});
  const setDraft = useCallback((id, text) => {
    setDrafts((prev) => {
      const next = { ...prev, [id]: text };
      if (text === undefined) delete next[id];
      return next;
    });
  }, []);

  const hasDrafts = Object.keys(drafts).length > 0;
  useEffect(() => {
    if (!hasDrafts) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasDrafts]);

  return (
    <div className="flex h-full">
      <aside
        className={`w-full shrink-0 flex-col border-line bg-surface lg:flex lg:w-72 lg:border-r ${
          patientId ? "hidden" : "flex"
        }`}
      >
        <PatientList
          patients={patients}
          selectedId={patientId}
          onSelect={(id) => id !== patientId && setParams({ patient: id })}
        />
      </aside>

      <div className={`min-w-0 flex-1 lg:block ${patientId ? "" : "hidden"}`}>
        {patientId ? (
          <PatientRecord
            key={patientId}
            patientId={patientId}
            sessionId={sessionId}
            onSession={(id) => setParams({ patient: patientId, session: id }, { replace: true })}
            onBack={() => setParams({})}
            drafts={drafts}
            onDraft={setDraft}
          />
        ) : (
          <div className="px-6 py-6">
            <EmptyState title={t("doctor.choosePatient")}>{t("doctor.choosePatientBody")}</EmptyState>
          </div>
        )}
      </div>
    </div>
  );
}
