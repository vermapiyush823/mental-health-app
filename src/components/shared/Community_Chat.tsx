"use client";
import { useState, useEffect, useRef, useLayoutEffect } from "react";
import { api, useData, useAction, Modal } from "./UI";
import {
  TrashIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
  UserGroupIcon,
  FlagIcon,
  SpeakerXMarkIcon,
  ChatBubbleLeftRightIcon,
  ArrowUpIcon,
} from "@heroicons/react/24/outline";
import styles from "./Community.module.css";
type Post = {
  own: boolean;
  _id: string;
  userId: string;
  createdAt: string;
  username: string;
  message: string;
};
type Feed = {
  messages: Post[];
  queue: { id: string; text: string }[];
  muted: string[];
  reporting: boolean;
};
export default function Community() {
  const [limit, more] = useState(30),
    [text, write] = useState(""),
    [receipt, say] = useState(""),
    [live, online] = useState(false),
    [selected, select] = useState<Post>(),
    [anchor, pin] = useState("");
  const { data, status, reload } = useData<Feed>(
    "community-chat?limit=" + limit,
  );

  const action = useAction(),
    feed = useRef<HTMLDivElement>(null),
    input = useRef<HTMLTextAreaElement>(null);
  const posts = data?.messages.slice().reverse() ?? [];
  const newest = posts[0]?._id;
  const pending = Math.max(
    0,
    posts.findIndex((post) => post._id === anchor),
  );
  useEffect(() => {
    function track() {
      if (!feed.current) return;
      if (feed.current.getBoundingClientRect().top >= 0) pin("");
      else if (newest) pin((previous) => previous || newest);
    }
    window.addEventListener("scroll", track, { passive: true });
    return () => window.removeEventListener("scroll", track);
  }, [newest]);
  useLayoutEffect(() => {
    if (!input.current) return;
    input.current.style.height = "auto";
    input.current.style.height = input.current.scrollHeight + "px";
  }, [text]);
  useEffect(() => {
    const events = new EventSource("/api/community-chat/sse");
    events.onopen = () => {
      online(true);
      reload();
    };
    events.onmessage = reload;
    events.onerror = () => online(false);
    return () => events.close();
  }, [reload]);
  function change(body: Record<string, unknown>, del = false) {
    action.run(async () => {
      say("");
      const result = await api(
        "community-chat/" + (del ? "delete" : "add"),
        body,
        del ? "DELETE" : "POST",
      );
      if (body.message) {
        write("");
        pin("");
      }
      if (del) select(undefined);
      if (result.receipt) say("Report received · " + result.receipt);
      await reload();
    });
  }
  return (
    <div className={styles.community}>
      <h1>Community</h1>
      <article className={styles.composer}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) change({ message: text.trim() });
          }}
        >
          <div className={styles.row}>
            <span className={styles.avatar}>
              <PencilSquareIcon width={23} />
            </span>
            <h2>Create a post</h2>
          </div>
          <textarea
            ref={input}
            aria-label="Community post"
            aria-describedby="audience"
            placeholder="Share a thought, a small win, or a question…"
            maxLength={1500}
            required
            value={text}
            readOnly={action.busy}
            onChange={(e) => write(e.target.value)}
          />
          <div className={styles.toolbar}>
            <small id="audience">
              <UserGroupIcon width={19} /> All members can see your name and
              post. Keep personal details private.
            </small>
            <div className={styles.row}>
              {text.length > 0 && <small>{text.length}/1500</small>}
              <button
                className="primary"
                disabled={!text.trim() || action.busy}
              >
                <PaperAirplaneIcon width={18} /> Post
              </button>
            </div>
          </div>
        </form>
      </article>
      {data?.muted?.map((id, i) => (
        <button key={id} onClick={() => change({ unmute: id })}>
          Unmute member {i + 1}
        </button>
      ))}
      <div ref={feed} className={styles.feed}>
        <div className={styles.row}>
          <h2>Latest posts</h2>
          <small className={styles.connection} data-live={live} role="status">
            {live ? "Live" : "Reconnecting…"}
          </small>
        </div>
        {status}
        {pending > 0 && (
          <button
            className={styles.fresh}
            onClick={() => {
              pin("");
              feed.current?.scrollIntoView();
            }}
          >
            <ArrowUpIcon width={18} />
            {pending} new {pending === 1 ? "post" : "posts"}
          </button>
        )}
        {!selected && action.warning}
        {receipt && <p role="status">{receipt}</p>}
        {data && !posts.length && (
          <article className={styles.empty}>
            <span className={styles.avatar}>
              <ChatBubbleLeftRightIcon width={30} />
            </span>
            <h3>No posts yet</h3>
            <p>
              Start the conversation with something that made you smile today.
            </p>
            <button className="quiet" onClick={() => input.current?.focus()}>
              Write a post
            </button>
          </article>
        )}
        {posts.slice(pending).map((m) => {
          const date = new Date(m.createdAt);
          return (
            <article key={m._id} className={styles.post}>
              <div className={styles.row}>
                <span
                  aria-hidden="true"
                  className={styles.avatar}
                  data-own={m.own}
                >
                  {m.username
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((part) => Array.from(part)[0])
                    .join("")
                    .toUpperCase()}
                </span>
                <div className={styles.author}>
                  <strong>{m.username}</strong>
                  {m.own && <span>You</span>}
                  <time dateTime={m.createdAt}>
                    {date.toLocaleString(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </time>
                </div>
                {m.own && (
                  <button
                    className={styles.trash}
                    title="Delete post"
                    aria-label="Delete post"
                    disabled={action.busy}
                    onClick={() => {
                      action.fail("");
                      select(m);
                    }}
                  >
                    <TrashIcon width={21} />
                  </button>
                )}
              </div>
              <p>{m.message}</p>
              {!m.own && (
                <div className={styles.controls}>
                  <button
                    className="quiet"
                    disabled={action.busy}
                    onClick={() => change({ mute: m.userId })}
                  >
                    <SpeakerXMarkIcon width={17} />
                    Mute
                  </button>
                  {data?.reporting && (
                    <button
                      className="quiet"
                      disabled={action.busy}
                      onClick={() =>
                        confirm("Report to a community reviewer?") &&
                        change({ report: m._id })
                      }
                    >
                      <FlagIcon width={17} />
                      Report
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
        {posts.length === limit && limit < 200 && (
          <button onClick={() => more(Math.min(200, limit + 30))}>
            Earlier posts
          </button>
        )}
      </div>
      {selected && (
        <Modal
          title="Delete post?"
          busy={action.busy}
          close={() => {
            select(undefined);
            action.fail("");
          }}
        >
          <p>This will remove your post for everyone. You can’t undo this.</p>
          <blockquote className={styles.preview}>{selected.message}</blockquote>
          {action.warning}
          <div className="actions">
            <button
              disabled={action.busy}
              onClick={() => {
                select(undefined);
                action.fail("");
              }}
            >
              Cancel
            </button>
            <button
              className={styles.remove}
              disabled={action.busy}
              onClick={() => change({ id: selected._id }, true)}
            >
              <TrashIcon width={18} />
              {action.busy ? "Deleting…" : "Delete"}
            </button>
          </div>
        </Modal>
      )}
      {data?.queue.map((q) => (
        <article key={q.id}>
          <h2>Review report</h2>
          <p>{q.text || "Post removed"}</p>
          <button onClick={() => change({ resolve: q.id })}>Dismiss</button>
          <button onClick={() => change({ resolve: q.id, remove: true })}>
            Remove post
          </button>
        </article>
      ))}
    </div>
  );
}
