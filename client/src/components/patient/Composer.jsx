import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { PaperPlaneRightIcon } from "@phosphor-icons/react";
import { Button } from "../ui";

// `onSend` resolves to true once the message is saved; until then the text stays
// in the box so that nothing the patient wrote is lost.
export default function Composer({ busy, onSend }) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const input = useRef(null);

  // Ready to type after each reply. Not on touch, where it opens the keyboard.
  useEffect(() => {
    if (!busy && window.matchMedia("(pointer: fine)").matches) {
      input.current.focus({ preventScroll: true });
    }
  }, [busy]);

  async function onSubmit(e) {
    e.preventDefault();
    if (busy || !text.trim()) return;
    if (await onSend(text.trim())) setText("");
  }

  function onKeyDown(e) {
    if (e.key !== "Enter" || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    if (!e.repeat) e.currentTarget.form.requestSubmit();
  }

  return (
    <form onSubmit={onSubmit}>
      <div className="flex items-end gap-3">
        <label className="flex-1">
          <span className="sr-only">{t("patient.yourMessage")}</span>
          <textarea
            ref={input}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t("patient.typeMessage")}
            className="control block field-sizing-content max-h-40 resize-none"
          />
        </label>
        <Button type="submit" disabled={busy || !text.trim()} aria-label={t("patient.send")}>
          <span className="hidden sm:inline">{t("patient.send")}</span>
          <PaperPlaneRightIcon size={18} weight="fill" aria-hidden="true" />
        </Button>
      </div>
      <p className="mt-2 text-sm text-ink-muted">
        <span className="hidden pointer-fine:inline">{t("patient.keys")} </span>
        {t("patient.emergency")}
      </p>
    </form>
  );
}
