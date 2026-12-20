"use client";
import { PlusIcon, ArrowRightIcon } from "@heroicons/react/24/outline";
import { useState, useEffect } from "react";
import { api, Field, Save, useAction, useData, device, useClock } from "./UI";
import { localDate } from "~/lib/calendar";
type Goal = {
  _id: string;
  description: string;
  completed: boolean;
  completedDay?: string;
  daily: boolean;
  paused: boolean;
  reminder?: string;
};
export type Goals = {
  goals: Goal[];
  dismissed: string[];
  zone?: string;
  start?: string;
  end?: string;
};
export default function PersonalGoals({
  draft,
  clear,
  query,
}: {
  draft: string;
  clear: () => void;
  query: ReturnType<typeof useData<Goals>>;
}) {
  const { data, status, reload } = query,
    action = useAction(),
    now = useClock();
  const [edit, set] = useState<Partial<Goal>>(),
    [notice, show] = useState("");
  useEffect(() => {
    if (draft) {
      set({ description: draft });
      document.getElementById("goals")?.scrollIntoView();
    }
  }, [draft]);
  const zone = data?.zone || device(),
    day = now && localDate(now, zone);
  const done = (g: Goal) => g.completed && (!g.daily || g.completedDay === day);
  const goals = data?.goals || [];
  const clock =
    now?.toLocaleTimeString("en-GB", {
      timeZone: zone,
      hour: "2-digit",
      minute: "2-digit",
    }) || "";
  const { start, end } = data || {};
  const quiet =
    start &&
    end &&
    (start < end
      ? clock >= start && clock < end
      : clock >= start || clock < end);
  const [expanded, expand] = useState(false);
  const [selected, choose] = useState("");
  const focus =
    goals.find((g) => g._id === selected) ||
    goals.find((g) => !done(g)) ||
    goals[0];
  const visible = expanded
    ? goals
    : goals.filter(
        (g) =>
          g === focus ||
          (!g.paused &&
            !quiet &&
            !done(g) &&
            g.reminder &&
            clock >= g.reminder),
      );
  function change(path: string, body: object) {
    action.run(async () => {
      await api("personal-goals/" + path, body);
      await reload();
      set(undefined);
      clear();
      show("Goals updated");
    });
  }
  return (
    <article id="goals">
      <div className="row">
        <h2>Small steps</h2>
        {!edit && (
          <button
            className="round"
            aria-label="New goal"
            onClick={() => set({})}
          >
            <PlusIcon width={20} />
          </button>
        )}
      </div>
      {status}
      {data && (
        <>
          <p>
            {goals.length
              ? goals.filter(done).length + " of " + goals.length + " complete"
              : "Choose one small thing to make time for today."}
          </p>
          {goals.length > 1 && (
            <button
              className="quiet"
              aria-expanded={expanded}
              onClick={() => expand(!expanded)}
            >
              {expanded ? "Show focus goal" : "View all goals"}
            </button>
          )}
          {visible.map((g) => (
            <div key={g._id}>
              <label className="choice">
                <input
                  type="checkbox"
                  checked={done(g)}
                  disabled={action.busy}
                  onChange={() => {
                    choose(g._id);
                    change("update", { id: g._id, completed: !done(g), zone });
                  }}
                />
                <span>{g.description}</span>
              </label>
              {g.reminder &&
                !quiet &&
                !g.paused &&
                !done(g) &&
                clock >= g.reminder && (
                  <div className="skeleton" role="status">
                    Reminder · {g.description}
                  </div>
                )}
              <div className="actions">
                {expanded && focus !== g && (
                  <button
                    onClick={() => {
                      choose(g._id);
                      expand(false);
                    }}
                  >
                    Focus
                  </button>
                )}
                {done(g) && (
                  <button
                    className="quiet"
                    onClick={() =>
                      change("update", { id: g._id, completed: false, zone })
                    }
                  >
                    Undo
                  </button>
                )}
                <button className="quiet" onClick={() => set(g)}>
                  Edit
                </button>
                {g.reminder && (
                  <button
                    className="quiet"
                    onClick={() =>
                      change("update", { id: g._id, paused: !g.paused })
                    }
                  >
                    {g.paused ? "Resume" : "Pause"} {g.reminder}
                  </button>
                )}
                <button
                  className="quiet"
                  onClick={() =>
                    confirm("Delete goal?") && change("delete", { id: g._id })
                  }
                >
                  Delete
                </button>
              </div>
              <hr />
            </div>
          ))}
          {edit ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                change(edit._id ? "update" : "add", { ...edit, id: edit._id });
              }}
            >
              <Field
                label="Your goal"
                required
                maxLength={1000}
                value={edit.description || ""}
                onChange={(e) => set({ ...edit, description: e.target.value })}
              />
              <label className="choice">
                <input
                  type="checkbox"
                  checked={!!edit.daily}
                  onChange={(e) => set({ ...edit, daily: e.target.checked })}
                />
                Repeat daily
              </label>
              <Field
                label="Home reminder (optional)"
                type="time"
                value={edit.reminder || ""}
                onChange={(e) => set({ ...edit, reminder: e.target.value })}
              />
              <small>
                Shown on Home while open. Set quiet hours in Profile.
              </small>
              <Save busy={action.busy} />
              <button
                type="button"
                onClick={() => {
                  set(undefined);
                  clear();
                }}
              >
                Cancel
              </button>
            </form>
          ) : (
            <button className="newgoal" onClick={() => set({})}>
              {goals.length ? "Add goal" : "Create your first goal"}
              <ArrowRightIcon width={18} />
            </button>
          )}
        </>
      )}
      {action.warning}
      <small role="status">{notice}</small>
    </article>
  );
}
