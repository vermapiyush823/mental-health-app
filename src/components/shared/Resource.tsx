"use client";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Article, Bookmark, Meta } from "./ResourcesList";
import { useData } from "./UI";
export default function Resource() {
  const { resourceId } = useParams();
  const {
    data: r,
    reload,
    status,
  } = useData<Article>(
    "resources/bookmark?resourceId=" + encodeURIComponent(String(resourceId)),
  );
  return (
    <article className="read">
      <Link href="/resources">All resources</Link>
      {status}
      {r ? (
        <>
          <div className="row sticky">
            <Meta item={r} />
            <Bookmark item={r} reload={reload} />
          </div>
          <h1>{r.title}</h1>
          {r.imageUrl &&
            /^data:image\/(png|jpeg|webp);|^https:\/\//.test(r.imageUrl) && (
              <img
                src={r.imageUrl}
                alt=""
                referrerPolicy="no-referrer"
                onError={(e) => (e.currentTarget.hidden = true)}
              />
            )}
          <p style={{ whiteSpace: "pre-line" }}>{r.description}</p>
          {r.sections?.map((s, i) => (
            <section key={i}>
              <h2>{s.heading}</h2>
              <p>{s.description}</p>
              <ul>
                {s.list?.map((item, j) => (
                  <li key={j}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
          {r.relatedArticles?.map((a, i) => (
            <section key={i}>
              <h3>{a.title}</h3>
              <p>{a.description}</p>
              {a.link?.startsWith("https://") && (
                <a href={a.link} rel="noreferrer">
                  Read more
                </a>
              )}
            </section>
          ))}
        </>
      ) : (
        <p>This article may be unavailable.</p>
      )}
    </article>
  );
}
