import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ListIcon, PlusIcon } from "@phosphor-icons/react";
import { getJson, postJson } from "../api";
import { useFormat } from "../hooks/useFormat";
import { numberSessions } from "../utils/sessions";
import Composer from "../components/patient/Composer";
import ConversationList from "../components/patient/ConversationList";
import DetailsForm from "../components/patient/DetailsForm";
import MessageList from "../components/patient/MessageList";
import { Button, ConfirmDialog, Notice, NoticeAction, Skeleton } from "../components/ui";

const byNewest = (a, b) => new Date(b.created_at) - new Date(a.created_at);

export default function PatientHome() {
  const { t } = useTranslation();
  const { lang } = useFormat();

  const [profile, setProfile] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loadState, setLoadState] = useState("loading"); // loading | ready | failed

  // `currentId` is the conversation on screen; it may be a finished one
  const [currentId, setCurrentId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messagesState, setMessagesState] = useState("ready");
  const latestOpen = useRef(null);

  const [pending, setPending] = useState(null); // start | send | reply | finish | continue
  const [error, setError] = useState(null); // { key, retry? }
  const [confirming, setConfirming] = useState(null); // finish | replace | continue
  const [showList, setShowList] = useState(false); // small screens only

  const numbers = useMemo(() => numberSessions(sessions), [sessions]);
  const active = sessions.find((s) => s.status === "active");
  const current = sessions.find((s) => s.id === currentId);

  const openConversation = useCallback(async (id) => {
    latestOpen.current = id;
    setCurrentId(id);
    setError(null);
    setShowList(false);
    setMessages([]);
    setMessagesState("loading");
    try {
      const loaded = await getJson(`/api/patient/chat/${id}/messages`);
      if (latestOpen.current !== id) return;
      setMessages(loaded);
      setMessagesState("ready");
    } catch {
      if (latestOpen.current === id) setMessagesState("failed");
    }
  }, []);

  const load = useCallback(async () => {
    setLoadState("loading");
    try {
      const [me, history] = await Promise.all([
        getJson("/api/patient/me"),
        getJson("/api/patient/chat/history?limit=100"),
      ]);
      setProfile(me);
      setSessions(history);
      setLoadState("ready");
      const inProgress = history.find((s) => s.status === "active");
      if (inProgress) openConversation(inProgress.id);
    } catch {
      setLoadState("failed");
    }
  }, [openConversation]);

  useEffect(() => {
    load();
  }, [load]);

  function markFinished(id) {
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, status: "ended" } : s)));
  }

  // The server allows one conversation in progress, and finishes any other
  function makeActive(session) {
    setSessions((prev) =>
      [
        session,
        ...prev
          .filter((s) => s.id !== session.id)
          .map((s) => (s.status === "active" ? { ...s, status: "ended" } : s)),
      ].sort(byNewest)
    );
  }

  async function requestReply(sessionId, body, errorKey) {
    setPending("reply");
    setError(null);
    try {
      const reply = await postJson(`/api/ai/patient/chat/${sessionId}/reply`, { ...body, lang });
      setMessages((prev) => [...prev, reply]);
      if (reply.auto_end) markFinished(sessionId);
    } catch {
      setError({ key: errorKey, retry: () => requestReply(sessionId, body, errorKey) });
    } finally {
      setPending(null);
    }
  }

  async function startConversation() {
    setPending("start");
    setError(null);
    setShowList(false);
    let session;
    try {
      session = await postJson("/api/patient/chat/start");
    } catch {
      setError({ key: "errors.startSession" });
      setPending(null);
      return;
    }
    latestOpen.current = session.id;
    makeActive(session);
    setCurrentId(session.id);
    setMessages([]);
    setMessagesState("ready");
    await requestReply(session.id, { kickoff: true }, "errors.aiStart");
  }

  async function sendMessage(content) {
    setPending("send");
    setError(null);
    try {
      const saved = await postJson(`/api/patient/chat/${currentId}/message`, { content });
      setMessages((prev) => [...prev, saved]);
    } catch {
      setError({ key: "errors.sendMessage" });
      setPending(null);
      return false;
    }
    requestReply(currentId, { userText: content }, "errors.aiReply");
    return true;
  }

  async function finishConversation() {
    setPending("finish");
    setError(null);
    try {
      await postJson("/api/patient/chat/end", { sessionId: currentId });
      markFinished(currentId);
    } catch {
      setError({ key: "errors.finishSession" });
    } finally {
      setPending(null);
    }
  }

  async function continueConversation() {
    setPending("continue");
    setError(null);
    try {
      makeActive(await postJson(`/api/patient/chat/${currentId}/resume`));
    } catch {
      setError({ key: "errors.continueSession" });
    } finally {
      setPending(null);
    }
  }

  if (loadState === "loading") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <Skeleton label={t("common.loading")} />
      </div>
    );
  }

  if (loadState === "failed") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <Notice action={<NoticeAction onClick={load}>{t("common.tryAgain")}</NoticeAction>}>
          {t("errors.loadConversations")}
        </Notice>
      </div>
    );
  }

  const needsDetails = !profile.full_name || !profile.date_of_birth || !profile.sex;
  if (needsDetails && !active) {
    return (
      <DetailsForm
        profile={profile}
        onSaved={(details) => {
          setProfile((p) => ({ ...p, ...details }));
          startConversation();
        }}
      />
    );
  }

  const isActive = current?.status === "active";
  const dialogs = {
    finish: { title: "finishTitle", body: "finishBody", confirm: "finishConfirm", run: finishConversation },
    replace: { title: "replaceTitle", body: "replaceBody", confirm: "replaceConfirm", run: startConversation },
    continue: { title: "continueTitle", body: "continueBody", confirm: "continueConfirm", run: continueConversation },
  };
  const dialog = dialogs[confirming];
  const requestStart = () => (active ? setConfirming("replace") : startConversation());

  const errorNotice = error && (
    <Notice
      className="mb-3"
      action={
        error.retry && <NoticeAction onClick={error.retry}>{t("common.tryAgain")}</NoticeAction>
      }
    >
      {t(error.key)}
    </Notice>
  );

  return (
    <div className="flex h-full">
      <aside
        className={`w-full shrink-0 flex-col border-line bg-surface lg:flex lg:w-72 lg:border-r ${
          showList ? "flex" : "hidden"
        }`}
      >
        <div className="space-y-4 p-4">
          <div className="flex min-h-11 items-center justify-between">
            <h2 className="text-lg font-bold">{t("patient.conversations")}</h2>
            <Button variant="quiet" className="lg:hidden" onClick={() => setShowList(false)}>
              {t("patient.backToConversation")}
            </Button>
          </div>
          <Button variant="secondary" className="w-full" disabled={!!pending} onClick={requestStart}>
            <PlusIcon size={18} weight="bold" aria-hidden="true" />
            {t("patient.new")}
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pb-4">
          <ConversationList
            sessions={sessions}
            numbers={numbers}
            currentId={currentId}
            disabled={!!pending}
            onOpen={openConversation}
          />
        </div>
      </aside>

      <section
        className={`min-w-0 flex-1 flex-col bg-surface lg:flex ${showList ? "hidden" : "flex"}`}
      >
        <div
          className={`flex min-h-15 shrink-0 items-center gap-3 border-b border-line px-4 py-2 sm:px-6 ${
            current ? "" : "lg:hidden"
          }`}
        >
          <Button
            variant="quiet"
            className="-ml-3 px-3 lg:hidden"
            aria-label={t("patient.conversations")}
            onClick={() => setShowList(true)}
          >
            <ListIcon size={22} aria-hidden="true" />
          </Button>
          {current ? (
            <h1 className="min-w-0 flex-1 truncate text-lg font-bold">
              {t("patient.conversation", { n: numbers.get(current.id) })}
            </h1>
          ) : (
            <p className="text-lg font-bold">{t("patient.conversations")}</p>
          )}
          {isActive && (
            <Button
              variant="secondary"
              busy={pending === "finish"}
              disabled={!!pending}
              onClick={() => setConfirming("finish")}
            >
              {t("patient.finish")}
            </Button>
          )}
        </div>

        {!current ? (
          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
              {errorNotice}
              <h1 className="text-3xl font-bold">{t("patient.welcomeTitle")}</h1>
              <p className="mt-3 max-w-[58ch] text-lg text-ink-muted">{t("patient.welcomeBody")}</p>
              <Button className="mt-8" busy={pending === "start"} onClick={startConversation}>
                {pending === "start" ? t("patient.starting") : t("patient.start")}
              </Button>
              <p className="mt-8 text-sm text-ink-muted">{t("patient.emergency")}</p>
            </div>
          </div>
        ) : (
          <>
            {messagesState === "ready" ? (
              <MessageList messages={messages} writing={pending === "reply"} />
            ) : (
              <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6">
                {messagesState === "loading" ? (
                  <Skeleton label={t("common.loading")} />
                ) : (
                  <Notice
                    action={
                      <NoticeAction onClick={() => openConversation(currentId)}>
                        {t("common.tryAgain")}
                      </NoticeAction>
                    }
                  >
                    {t("errors.loadMessages")}
                  </Notice>
                )}
              </div>
            )}

            <div className="shrink-0 border-t border-line">
              <div className="mx-auto max-w-3xl px-4 py-4 sm:px-6">
                {errorNotice}
                {isActive ? (
                  <Composer key={currentId} busy={!!pending} onSend={sendMessage} />
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                    <p className="flex-1 basis-60">{t("patient.finished")}</p>
                    <Button
                      variant="secondary"
                      busy={pending === "continue"}
                      disabled={!!pending}
                      onClick={() => (active ? setConfirming("continue") : continueConversation())}
                    >
                      {t("patient.continue")}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </section>

      <ConfirmDialog
        open={!!dialog}
        title={dialog ? t(`patient.${dialog.title}`) : ""}
        body={dialog ? t(`patient.${dialog.body}`) : ""}
        confirmLabel={dialog ? t(`patient.${dialog.confirm}`) : ""}
        cancelLabel={t("common.cancel")}
        onClose={() => setConfirming(null)}
        onConfirm={() => {
          setConfirming(null);
          dialog.run();
        }}
      />
    </div>
  );
}
