import { useTranslation } from "react-i18next";
import { useFormat } from "../../hooks/useFormat";
import { useResource } from "../../hooks/useResource";
import Markdown from "../Markdown";
import { EmptyState, Notice, NoticeAction, Skeleton } from "../ui";

export default function Transcript({ session }) {
  const { t } = useTranslation();
  const format = useFormat();
  const messages = useResource(`/api/doctor/sessions/${session.id}/messages`);

  if (messages.loading) return <Skeleton label={t("doctor.loadingTranscript")} lines={6} />;
  if (messages.failed) {
    return (
      <Notice action={<NoticeAction onClick={messages.reload}>{t("common.tryAgain")}</NoticeAction>}>
        {t("errors.loadTranscript")}
      </Notice>
    );
  }
  if (messages.data.length === 0) return <EmptyState title={t("doctor.noMessages")} />;

  // Set like an interview: the patient's words carry the weight
  return (
    <ol className="max-w-3xl space-y-5">
      {messages.data.map((m) => {
        const fromPatient = m.sender === "patient";
        return (
          <li key={m.id} className="grid gap-x-6 gap-y-0.5 sm:grid-cols-[7rem_1fr]">
            <p className="flex items-baseline gap-2 text-sm text-ink-muted sm:block sm:pt-0.5">
              <span className={`font-semibold ${fromPatient ? "text-ink" : ""}`}>
                {t(fromPatient ? "doctor.patientLabel" : "doctor.careAI")}
              </span>{" "}
              <time dateTime={m.created_at} className="sm:block">
                {format.time(m.created_at)}
              </time>
            </p>
            {fromPatient ? (
              <p className="border-l-4 border-record pl-4 font-semibold leading-relaxed whitespace-pre-wrap wrap-anywhere">
                {m.content}
              </p>
            ) : (
              <div className="border-l-4 border-transparent pl-4">
                <Markdown text={m.content} />
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
