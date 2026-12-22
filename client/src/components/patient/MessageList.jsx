import { Fragment, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "../../hooks/useFormat";
import Markdown from "../Markdown";

export default function MessageList({ messages, writing }) {
  const { t } = useTranslation();
  const format = useFormat();
  const scroller = useRef(null);

  useEffect(() => {
    scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [messages, writing]);

  return (
    <div
      ref={scroller}
      role="log"
      tabIndex={0}
      aria-label={t("patient.conversations")}
      className="min-h-0 flex-1 overflow-y-auto focus-visible:-outline-offset-2"
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6 sm:px-6">
        {messages.map((m, i) => {
          const day = format.day(m.created_at);
          const newDay = i === 0 || format.day(messages[i - 1].created_at) !== day;
          return (
            <Fragment key={m.id}>
              {newDay && <p className="text-sm text-ink-muted first-letter:uppercase">{day}</p>}
              <Message message={m} time={format.time(m.created_at)} />
            </Fragment>
          );
        })}
        {messages.length === 0 && !writing && (
          <p className="text-ink-muted">{t("patient.noMessages")}</p>
        )}
        {writing && <p className="animate-pulse text-ink-muted">{t("patient.writing")}…</p>}
      </div>
    </div>
  );
}

function Message({ message, time }) {
  const { t } = useTranslation();
  const mine = message.sender === "patient";

  return (
    <div className={mine ? "max-w-[85%] self-end sm:max-w-[75%]" : "max-w-[92%] sm:max-w-[80%]"}>
      <p className={`mb-1 text-sm text-ink-muted ${mine ? "text-right" : ""}`}>
        <span className="font-semibold">{t(mine ? "patient.you" : "patient.careAI")}</span>{" "}
        <time dateTime={message.created_at}>{time}</time>
      </p>
      {mine ? (
        <p className="rounded-lg rounded-tr-none bg-tint px-4 py-3 leading-relaxed whitespace-pre-wrap wrap-anywhere">
          {message.content}
        </p>
      ) : (
        <Markdown text={message.content} />
      )}
    </div>
  );
}
