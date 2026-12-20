"use client";
import { useState } from "react";
import { api, useAction } from "./UI";

export default function DatabaseStatus({ message }: { message: string }) {
  const [retrying, retry] = useState(false);
  const action = useAction();
  return (
    <main className="read">
      <article>
        <h1>Revibe can’t connect</h1>
        <p role="alert">{message}</p>
        <div className="actions">
          <button
            className="primary"
            disabled={retrying || action.busy}
            onClick={() => {
              retry(true);
              window.location.reload();
            }}
          >
            {retrying ? "Reconnecting…" : "Try again"}
          </button>
          <button
            disabled={retrying || action.busy}
            onClick={() =>
              action.run(async () => {
                await api("auth/logout", {});
                try {
                  localStorage.setItem("revibe-session", String(Date.now()));
                } catch {}
                location.replace("/sign-in");
              })
            }
          >
            Sign out
          </button>
        </div>
        {action.warning}
      </article>
    </main>
  );
}
