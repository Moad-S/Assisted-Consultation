import { useTranslation } from "react-i18next";
import { useFormat } from "../../hooks/useFormat";

export default function ConversationList({ sessions, numbers, currentId, disabled, onOpen }) {
  const { t } = useTranslation();
  const format = useFormat();

  if (sessions.length === 0) {
    return <p className="px-4 py-3 text-ink-muted">{t("patient.noConversations")}</p>;
  }

  return (
    <ul>
      {sessions.map((s) => {
        const current = s.id === currentId;
        return (
          <li key={s.id}>
            <button
              type="button"
              disabled={disabled}
              aria-current={current || undefined}
              onClick={() => onOpen(s.id)}
              className={`w-full border-l-4 py-3 pr-4 pl-3 text-left focus-visible:-outline-offset-2 ${
                current ? "border-record bg-tint" : "border-transparent hover:bg-ground"
              }`}
            >
              <span className="block font-semibold">
                {t("patient.conversation", { n: numbers.get(s.id) })}
              </span>
              <span className="flex justify-between gap-3 text-sm text-ink-muted">
                <span>{format.date(s.created_at)}</span>
                <span className={s.status === "active" ? "font-semibold text-good" : ""}>
                  {t(`common.status.${s.status}`, s.status)}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
