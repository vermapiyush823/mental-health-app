"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { api, Field, useAction, useData } from "./UI";
export type Article = {
  _id: string;
  title: string;
  description: string;
  category: string;
  source?: string;
  timeToRead: string;
  saved: boolean;
  imageUrl?: string;
  tags: string[];
  sections: { heading: string; description: string; list: string[] }[];
  relatedArticles: { title: string; description: string; link?: string }[];
};
export function Bookmark({
  item,
  reload,
}: {
  item: Article;
  reload: () => Promise<void>;
}) {
  const a = useAction();
  return (
    <>
      <button
        aria-pressed={item.saved}
        disabled={a.busy}
        onClick={() =>
          a.run(async () => {
            await api("resources/bookmark", {
              resourceId: item._id,
              saved: !item.saved,
            });
            await reload();
          })
        }
      >
        {item.saved ? "Saved" : "Save article"}
      </button>
      {a.warning}
    </>
  );
}
export function Meta({ item }: { item: Article }) {
  return (
    <small>
      {item.source || "Source not listed"} · {item.timeToRead} · {item.category}
    </small>
  );
}
export default function Resources() {
  const { data, status, reload } = useData<Article[]>("resources/get");
  const [search, set] = useState(""),
    [topic, pick] = useState(""),
    [saved, filter] = useState(false),
    restored = useRef(false);
  useEffect(() => {
    const state = history.state?.library;
    if (state) {
      set(state.search);
      pick(state.topic);
      filter(state.saved);
    }
  }, []);
  useEffect(() => {
    if (data && !restored.current) {
      restored.current = true;
      window.scrollTo(0, history.state?.library?.y || 0);
    }
  }, [data]);
  const items = data?.filter(
    (r) =>
      (!topic || r.category === topic) &&
      (!saved || r.saved) &&
      r.title.toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <div className="stack">
      <div className="row">
        <h1>Resources</h1>
        <Link href="/resources/add">Add resource</Link>
      </div>
      <article className="actions">
        <Field
          label="Search titles"
          type="search"
          value={search}
          onChange={(e) => set(e.target.value)}
        />
        <label>
          Topic
          <select value={topic} onChange={(e) => pick(e.target.value)}>
            <option value="">All topics</option>
            {Array.from(new Set(data?.map((r) => r.category))).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <button aria-pressed={saved} onClick={() => filter(!saved)}>
          Saved only
        </button>
      </article>
      {status}
      {items && !items.length && (
        <article>
          No matching articles.{" "}
          <button
            onClick={() => {
              set("");
              pick("");
              filter(false);
            }}
          >
            Clear filters
          </button>
        </article>
      )}
      <div className="cards">
        {items?.map((r) => (
          <article key={r._id}>
            <Meta item={r} />
            <h2>
              <Link
                onClick={() =>
                  history.replaceState(
                    {
                      ...history.state,
                      library: { search, topic, saved, y: scrollY },
                    },
                    "",
                  )
                }
                href={"/resources/me/" + r._id}
              >
                {r.title}
              </Link>
            </h2>
            <Bookmark item={r} reload={reload} />
          </article>
        ))}
      </div>
    </div>
  );
}
