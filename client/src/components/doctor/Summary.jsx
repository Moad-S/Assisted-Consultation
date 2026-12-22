import { useTranslation } from "react-i18next";
import { useFormat } from "../../hooks/useFormat";
import { useResource } from "../../hooks/useResource";
import Markdown from "../Markdown";
import { Button, EmptyState, Notice, NoticeAction, Skeleton } from "../ui";

export default function Summary({ session }) {
  const { t } = useTranslation();
  const format = useFormat();
  const summary = useResource(`/api/doctor/sessions/${session.id}/summary`);

  if (summary.loading) return <Skeleton label={t("doctor.loadingSummary")} lines={6} />;
  if (summary.failed) {
    return (
      <Notice action={<NoticeAction onClick={summary.reload}>{t("common.tryAgain")}</NoticeAction>}>
        {t("errors.loadSummary")}
      </Notice>
    );
  }

  if (!summary.data?.summary_md) {
    const finished = (summary.data?.status || session.status) !== "active";
    return (
      <EmptyState title={t("doctor.noSummary")}>
        <p>{t(finished ? "doctor.noSummaryEnded" : "doctor.noSummaryActive")}</p>
        <Button variant="secondary" className="mt-5" busy={summary.reloading} onClick={summary.reload}>
          {t("doctor.checkAgain")}
        </Button>
      </EmptyState>
    );
  }

  return (
    <>
      <p className="mb-6 max-w-[72ch] text-sm text-ink-muted">
        {t("doctor.aiSummary", { date: format.dateTime(summary.data.summary_at) })}
      </p>
      <Markdown text={summary.data.summary_md} variant="document" />
    </>
  );
}
