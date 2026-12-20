"use client";
import { useEffect, useState, useRef } from "react";
import {
  ClockIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
  AdjustmentsHorizontalIcon,
  HeartIcon,
  ArrowUpRightIcon,
  ArrowPathIcon,
  ChatBubbleLeftRightIcon,
} from "@heroicons/react/24/outline";
import { api, device, Modal, useAction, useData } from "./UI";
import { Logo } from "./Iris";
import Contacts from "./Support_network";
import styles from "./Chatbot.module.css";

type Past = {
  chatId: string;
  date: string;
  userMessage: string[];
  chatbotMessage: string[];
};
function Bubble({
  mine,
  children,
}: {
  mine: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={mine ? styles.outgoing : styles.incoming}>
      {!mine && (
        <span className={styles.avatar}>
          <Logo />
        </span>
      )}
      <div>
        <span className="sr-only">{mine ? "You" : "Revibe AI"}</span>
        {children}
      </div>
    </div>
  );
}
function History() {
  const { data, status } = useData<Past[]>("chat/get");
  return (
    <div className={styles.archive}>
      {status}
      {data && !data.length && (
        <p>
          No saved conversations. Turn on history in chat settings to save new
          messages.
        </p>
      )}
      {data?.map((c, i) => (
        <details key={c.chatId + i}>
          <summary>{new Date(c.date).toLocaleString()}</summary>
          {c.userMessage.map((m, j) => (
            <div key={j}>
              <Bubble mine>{m}</Bubble>
              {c.chatbotMessage[j] && (
                <Bubble mine={false}>{c.chatbotMessage[j]}</Bubble>
              )}
            </div>
          ))}
        </details>
      ))}
    </div>
  );
}
const starters = ["I need to vent", "Help me unwind", "Let’s reflect on today"];
export default function Chatbot() {
  const [messages, set] = useState<string[]>([]),
    [text, write] = useState(""),
    [share, include] = useState(false),
    [history, remember] = useState(false),
    [notice, say] = useState("");
  const [panel, view] = useState<"history" | "settings" | null>(null);
  const id = useRef(""),
    log = useRef<HTMLDivElement>(null),
    input = useRef<HTMLTextAreaElement>(null),
    action = useAction();
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, action.busy]);
  useEffect(() => {
    const field = input.current;
    if (field) {
      field.style.height = "auto";
      field.style.height = Math.min(116, field.scrollHeight) + "px";
    }
  }, [text]);
  function reset() {
    if (
      (text || messages.length) &&
      !confirm(
        "Start a new conversation? Unsaved messages and drafts will be cleared.",
      )
    )
      return;
    set([]);
    write("");
    id.current = "";
    say("");
    include(false);
    remember(false);
    action.fail("");
    input.current?.focus();
  }
  function send() {
    if (!text.trim() || action.busy) return;
    action.run(async () => {
      say("");
      id.current ||= crypto.randomUUID();
      const next = [...messages, text.trim()];
      const { answer, saved } = await api<{ answer: string; saved: boolean }>(
        "chat/add",
        {
          messages: next.slice(-21),
          share,
          history,
          consent: true,
          chatId: id.current,
          zone: device(),
        },
      );
      if (history && !saved) say("Reply received. Could not save history.");
      set([...next, answer]);
      write("");
      input.current?.focus();
    });
  }
  return (
    <>
      <h1 className={styles.title}>Support</h1>
      <div className={styles.layout}>
        <section
          className={styles.chat}
          aria-label="Revibe chat"
          id="conversation"
        >
          <div className={styles.bar}>
            <span className={styles.avatar}>
              <Logo />
            </span>
            <h2>
              Revibe <span>AI</span>
            </h2>
            <button
              type="button"
              title="Saved conversations"
              aria-label="Saved conversations"
              onClick={() => view("history")}
            >
              <ClockIcon />
            </button>
            <button
              type="button"
              title="New chat"
              aria-label="New chat"
              disabled={action.busy}
              onClick={reset}
            >
              <PencilSquareIcon />
              <span>New chat</span>
            </button>
          </div>
          <div
            className={styles.thread}
            ref={log}
            role="log"
            aria-label="Conversation"
            tabIndex={0}
          >
            {!messages.length && !action.busy ? (
              <div className={styles.welcome}>
                <div className={styles.mark}>
                  <Logo />
                </div>
                <h3>What’s on your mind?</h3>
                <p>Start anywhere. A few words are enough.</p>
                <div className={styles.prompts}>
                  {starters.map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => {
                        write(prompt);
                        action.fail("");
                        input.current?.focus();
                      }}
                    >
                      {prompt}
                      <ArrowUpRightIcon />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, i) => (
                <Bubble mine={i % 2 === 0} key={i}>
                  {m}
                </Bubble>
              ))
            )}
            {action.busy && (
              <>
                <Bubble mine>{text}</Bubble>
                <Bubble mine={false}>
                  <span className={styles.typing}>
                    <span className="sr-only">Writing a reply</span>
                    <i />
                    <i />
                    <i />
                  </span>
                </Bubble>
              </>
            )}
          </div>
          <div className={styles.dock}>
            {action.warning}
            {notice && <small role="status">{notice}</small>}
            <div className={styles.controls}>
              <a href="#people">
                <HeartIcon />
                Reach a person
              </a>
              <button
                title="Chat settings"
                disabled={action.busy}
                onClick={() => view("settings")}
              >
                <AdjustmentsHorizontalIcon />
                <span className="sr-only">Chat settings · </span>
                History {history ? "on" : "off"}
                {share ? " · Week shared" : ""}
              </button>
            </div>
            <form
              className={styles.composer}
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <textarea
                ref={input}
                aria-label="Message"
                rows={1}
                maxLength={4000}
                placeholder="Message Revibe…"
                readOnly={action.busy}
                value={text}
                onChange={(e) => {
                  write(e.target.value);
                  action.fail("");
                }}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing &&
                    !matchMedia("(pointer: coarse)").matches
                  ) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <button
                className={styles.send}
                disabled={!text.trim() || action.busy}
                aria-label={action.error ? "Retry message" : "Send message"}
                title={action.error ? "Retry message" : "Send message"}
              >
                {action.error ? <ArrowPathIcon /> : <PaperAirplaneIcon />}
              </button>
            </form>
            <small className={styles.fine}>
              NVIDIA receives your message
              {!messages.length
                ? " and up to 10 previous exchanges"
                : " and recent conversation"}
              {share ? " plus your weekly scores" : ""}. AI can make mistakes.
              This chat isn’t monitored for emergencies.
            </small>
          </div>
        </section>
        <aside className={styles.people}>
          <Contacts />
          <article>
            <h2>Urgent support</h2>
            <p>
              If you are in immediate danger, contact local emergency services.
            </p>
            <a href="https://findahelpline.com/" rel="noreferrer">
              Find support by country ↗
            </a>
          </article>
          <a href="#conversation" className={styles.back}>
            <ChatBubbleLeftRightIcon />
            Back to chat
          </a>
        </aside>
      </div>
      {panel && (
        <Modal
          title={panel === "history" ? "Saved conversations" : "Chat settings"}
          close={() => view(null)}
        >
          {panel === "history" ? (
            <History />
          ) : (
            <div>
              <p>
                NVIDIA receives your latest message to guide the tone, and up to
                ten recent exchanges to generate a reply. Your personal notes
                and contacts stay out of these requests.
              </p>
              <label className="choice">
                <input
                  type="checkbox"
                  checked={share}
                  onChange={(e) => include(e.target.checked)}
                />
                Include my past week
              </label>
              <small>
                Share seven dates and available mood scores with NVIDIA for each
                reply in this chat.
              </small>
              <hr />
              <label className="choice">
                <input
                  type="checkbox"
                  checked={history}
                  onChange={(e) => remember(e.target.checked)}
                />
                Save new messages and replies in Revibe
              </label>
              <small>
                Earlier messages stay as they are. Manage saved chats in
                Profile. Both options reset when you start a new chat.
              </small>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
