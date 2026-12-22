import { useState } from "react";
import { useTranslation } from "react-i18next";
import { postJson } from "../../api";
import { useFormat } from "../../hooks/useFormat";
import { useResource } from "../../hooks/useResource";
import { toList } from "../../utils/profile";
import { Button, Field, Notice, NoticeAction, Skeleton } from "../ui";

// `draft` lives in the page, so unsaved text survives switching tabs, patients
// and conversations. It is undefined when there are no unsaved changes.
export default function NoteEditor({ session, draft, onDraft, onSaved }) {
  const { t } = useTranslation();
  const format = useFormat();
  const note = useResource(`/api/doctor/sessions/${session.id}/note`);
  const [saved, setSaved] = useState(null); // the last response to a save made here
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (note.loading) return <Skeleton label={t("doctor.loadingNote")} lines={5} />;
  // Without the stored note, saving could overwrite it unseen
  if (note.failed) {
    return (
      <Notice action={<NoticeAction onClick={note.reload}>{t("common.tryAgain")}</NoticeAction>}>
        {t("errors.loadNote")}
      </Notice>
    );
  }

  const stored = saved || note.data;
  const storedText = stored?.note_md || "";
  const text = draft ?? storedText;
  const dirty = draft !== undefined;
  const prescriptions = toList(saved?.extracted_profile_patch?.doctor_prescriptions);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      setSaved(await postJson(`/api/doctor/sessions/${session.id}/note`, { note_md: text }));
      onDraft(undefined);
      onSaved();
    } catch {
      setError("errors.saveNote");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <Field label={t("doctor.noteLabel")} hint={t("doctor.noteHint")}>
        {(field) => (
          <textarea
            {...field}
            value={text}
            onChange={(e) =>
              onDraft(e.target.value === storedText ? undefined : e.target.value)
            }
            maxLength={20000}
            disabled={busy}
            className="control min-h-64 resize-y py-3 leading-relaxed"
          />
        )}
      </Field>

      {error && <Notice className="mt-4">{t(error)}</Notice>}

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button busy={busy} disabled={!dirty || !text.trim()} onClick={save}>
          {busy ? t("doctor.saving") : t("doctor.saveNote")}
        </Button>
        <p role="status" className="text-sm text-ink-muted">
          {dirty && <span className="font-semibold text-caution">{t("doctor.unsaved")}</span>}
          {!dirty && saved?.extracted_profile_patch && (
            <span className="font-semibold text-good">{t("doctor.profileUpdated")}</span>
          )}
          {!dirty && stored && !saved?.extracted_profile_patch && (
            <span>{t("doctor.saved", { date: format.dateTime(stored.updated_at) })}</span>
          )}
        </p>
      </div>

      {!dirty && prescriptions.length > 0 && (
        <p className="mt-3 text-sm">
          {t("doctor.prescriptionsAdded", { list: prescriptions.join("; ") })}
        </p>
      )}
    </div>
  );
}
