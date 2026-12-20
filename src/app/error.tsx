"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <article role="alert">
      We couldn’t open this page. <button onClick={reset}>Try again</button>
    </article>
  );
}
