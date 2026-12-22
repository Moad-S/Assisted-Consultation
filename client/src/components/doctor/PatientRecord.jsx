import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "../../hooks/useFormat";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { useResource } from "../../hooks/useResource";
import { numberSessions } from "../../utils/sessions";
import { EmptyState, Notice, NoticeAction, Skeleton } from "../ui";
import NoteEditor from "./NoteEditor";
import PatientBanner, { BackToList } from "./PatientBanner";
import ProfilePanel from "./ProfilePanel";
import Summary from "./Summary";
import Transcript from "./Transcript";

export default function PatientRecord({ patientId, sessionId, onSession, onBack, drafts, onDraft }) {
  const { t } = useTranslation();
  const format = useFormat();
  const patient = useResource(`/api/doctor/patients/${patientId}/profile`);
  const sessions = useResource(`/api/doctor/patients/${patientId}/sessions`);
  const [chosenTab, setChosenTab] = useState("summary");
  const tabRefs = useRef({});

  // With enough width the profile sits beside the tabs instead of in one
  const wide = useMediaQuery("(min-width: 80rem)");
  const tabs = ["summary", "transcript", "notes", ...(wide ? [] : ["profile"])];
  const tab = tabs.includes(chosenTab) ? chosenTab : "summary";

  const numbers = useMemo(() => numberSessions(sessions.data || []), [sessions.data]);
  const session = sessions.data?.find((s) => s.id === sessionId) || sessions.data?.[0];

  const reloadFailed = () => {
    if (patient.failed) patient.reload();
    if (sessions.failed) sessions.reload();
  };

  const loading = patient.loading || sessions.loading;
  if (loading || !patient.data || !sessions.data) {
    return (
      <div className="px-4 py-4 sm:px-6 lg:py-6">
        <BackToList onClick={onBack} className="mb-3 text-action" />
        {loading ? (
          <Skeleton label={t("doctor.loadingRecord")} lines={6} />
        ) : (
          <Notice
            action={<NoticeAction onClick={reloadFailed}>{t("common.tryAgain")}</NoticeAction>}
          >
            {t("errors.loadRecord")}
          </Notice>
        )}
      </div>
    );
  }

  function onTabKey(e) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length];
    setChosenTab(next);
    tabRefs.current[next].focus();
  }

  const profile = <ProfilePanel patient={patient.data} numbers={numbers} />;

  return (
    <div className="flex h-full flex-col">
      <PatientBanner patient={patient.data} onBack={onBack} />

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col bg-surface">
          <div className="flex shrink-0 flex-wrap items-end justify-between gap-x-8 border-b border-line px-4 sm:px-6">
            <div role="tablist" aria-label={t("doctor.tabs.label")} className="-mb-px flex gap-5 sm:gap-6">
              {tabs.map((id) => (
                <button
                  key={id}
                  ref={(el) => {
                    tabRefs.current[id] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${id}`}
                  aria-controls="record-panel"
                  aria-selected={tab === id}
                  tabIndex={tab === id ? 0 : -1}
                  onClick={() => setChosenTab(id)}
                  onKeyDown={onTabKey}
                  className={`min-h-12 border-b-3 pt-1 font-semibold ${
                    tab === id
                      ? "border-record text-record"
                      : "border-transparent text-ink-muted hover:text-ink"
                  }`}
                >
                  {t(`doctor.tabs.${id}`)}
                </button>
              ))}
            </div>

            {session && (
              <label className="order-first flex w-full items-center gap-3 pt-3 text-sm sm:order-none sm:w-auto sm:py-2">
                <span className="sr-only text-ink-muted sm:not-sr-only">{t("doctor.conversation")}</span>
                <select
                  value={session.id}
                  onChange={(e) => onSession(Number(e.target.value))}
                  className="control min-w-0 flex-1 sm:min-h-9 sm:w-auto sm:py-1 sm:text-sm"
                >
                  {sessions.data.map((s) => (
                    <option key={s.id} value={s.id}>
                      {t("doctor.conversationOption", {
                        n: numbers.get(s.id),
                        date: format.dateTime(s.created_at),
                        status: t(`common.status.${s.status}`, s.status).toLowerCase(),
                      })}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div
            role="tabpanel"
            id="record-panel"
            aria-labelledby={`tab-${tab}`}
            tabIndex={0}
            className="min-h-0 flex-1 overflow-y-auto px-4 py-6 focus-visible:-outline-offset-2 sm:px-6"
          >
            {patient.failed && (
              <Notice
                className="mb-6"
                action={
                  <NoticeAction onClick={patient.reload}>{t("common.tryAgain")}</NoticeAction>
                }
              >
                {t("errors.refreshProfile")}
              </Notice>
            )}
            {tab === "profile" ? (
              profile
            ) : !session ? (
              <EmptyState title={t("doctor.noConversations")}>
                {t("doctor.noConversationsBody")}
              </EmptyState>
            ) : (
              <>
                {tab === "summary" && <Summary key={session.id} session={session} />}
                {tab === "transcript" && <Transcript key={session.id} session={session} />}
                {tab === "notes" && (
                  <NoteEditor
                    key={session.id}
                    session={session}
                    draft={drafts[session.id]}
                    onDraft={(text) => onDraft(session.id, text)}
                    onSaved={patient.reload}
                  />
                )}
              </>
            )}
          </div>
        </div>

        {wide && (
          <aside
            aria-label={t("doctor.tabs.profile")}
            className="w-80 shrink-0 overflow-y-auto border-l border-line bg-ground px-6 py-6"
          >
            <h2 className="mb-5 text-lg font-bold">{t("doctor.tabs.profile")}</h2>
            {profile}
          </aside>
        )}
      </div>
    </div>
  );
}
