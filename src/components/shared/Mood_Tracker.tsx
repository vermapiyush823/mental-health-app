"use client";
import { Face } from "./Iris";
import { ArrowRightIcon, PencilSquareIcon } from "@heroicons/react/24/outline";
import { useEffect, useState, useRef } from "react";
import {
  Entry,
  labels,
  choices,
  details,
  limits,
  Summary,
} from "~/lib/calendar";
import { api, device, Modal, Save, useAction, Field } from "./UI";
export function CheckIn({
  entry,
  open,
  show,
  disabled,
  close,
  saved,
  day,
}: {
  entry?: Entry;
  open: boolean;
  show: (value: boolean) => void;
  disabled: boolean;
  close: () => void;
  saved: () => void;
  day: string;
}) {
  const [note, write] = useState(entry?.note || "");
  const [changedNote, setChangedNote] = useState(false);
  const [editing, setEditing] = useState(false);
  const [reported, choose] = useState(entry?.reported);
  const [values, set] = useState<Record<string, string | number>>(
    entry?.moodInput || {},
  );
  const [step, go] = useState(0),
    [dirty, mark] = useState(false);
  const id = useRef(""),
    action = useAction();
  const full =
    !!entry?.moodInput?.day_rating || process.env.NEXT_PUBLIC_QUICK === "off";
  const tracked = useRef(new Set<boolean>());
  const detailed = full || step > 0;
  useEffect(() => {
    if (
      process.env.NEXT_PUBLIC_CHECKIN_COUNTS !== "on" ||
      (!open && !dirty) ||
      entry ||
      tracked.current.has(detailed)
    )
      return;
    tracked.current.add(detailed);
    void api("mood-track/add", { event: "opened", detailed }).catch(
      () => undefined,
    );
  }, [entry, detailed, open, dirty]);
  function changed() {
    mark(true);
    id.current = "";
    action.fail("");
  }
  function submit() {
    if (step < 3 && (step || full)) {
      go(step + 1);
      return;
    }
    if (
      entry &&
      !confirm(
        "Replace today’s answer? You can request fresh analysis after saving.",
      )
    )
      return;
    action.run(async () => {
      id.current ||= crypto.randomUUID();
      const moodInput = step
        ? Object.fromEntries(
            Object.entries(values).map(([k, v]) => [
              k,
              k in limits ? Number(v) : v,
            ]),
          )
        : undefined;
      try {
        const result = await api("mood-track/add", {
          submissionId: id.current,
          entryId: entry?._id,
          reported,
          note: note.trim(),
          moodInput,
          zone: device(),
          day,
        });
        if (!result.entryId) throw Error();
        saved();
      } catch {
        throw Error(
          "We couldn’t confirm your save. Your answer is still here.",
        );
      }
    });
  }
  return (
    <>
      <div className="faces" role="group" aria-label="Choose your mood">
        {labels.map((label, i) => (
          <button
            key={label}
            type="button"
            disabled={disabled || action.busy}
            aria-pressed={reported === i + 1}
            aria-label={label + " · " + (i + 1) + " of 5"}
            onClick={() => {
              choose(i + 1);
              changed();
            }}
          >
            <Face value={i + 1} />
            {label}
          </button>
        ))}
      </div>
      <div className="actions">
        <button
          className="primary"
          disabled={disabled || action.busy}
          onClick={() => {
            if (!reported || full || (!dirty && entry)) show(true);
            else submit();
          }}
        >
          {open
            ? entry
              ? "Edit check-in"
              : "Check in today"
            : action.busy
              ? "Saving…"
              : action.error
                ? "Retry save"
                : dirty && reported && !full
                  ? "Save mood"
                  : entry
                    ? "Edit check-in"
                    : "Check in today"}
          <ArrowRightIcon width={19} />
        </button>
        <button
          className="quiet"
          disabled={disabled || action.busy}
          onClick={() => {
            setChangedNote(false);
            setEditing(true);
          }}
        >
          <PencilSquareIcon width={19} />
          {note ? "Edit note" : "Add a note"}
        </button>
        {!open && !full && reported && (
          <button
            disabled={disabled || action.busy}
            className="quiet"
            onClick={() => {
              go(1);
              show(true);
            }}
          >
            Add details
          </button>
        )}
      </div>
      {!open && action.warning}
      {editing && (
        <Modal
          dirty={changedNote}
          title="A note for today"
          close={() => setEditing(false)}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              write(
                String(new FormData(event.currentTarget).get("note")).trim(),
              );
              changed();
              setEditing(false);
            }}
          >
            <label>
              What’s on your mind?
              <textarea
                onChange={(e) => setChangedNote(e.target.value !== note)}
                name="note"
                maxLength={500}
                defaultValue={note}
              />
            </label>
            <small>
              Saved with your check-in. Notes stay out of automated chat and
              analysis.
            </small>
            <button className="primary">Done</button>
          </form>
        </Modal>
      )}
      {open && (
        <Modal
          title={
            step ? "Details · " + step + " of 3" : "How do you feel right now?"
          }
          close={() => {
            go(0);
            choose(entry?.reported);
            set(entry?.moodInput || {});
            write(entry?.note || "");
            id.current = "";
            mark(false);
            action.fail("");
            close();
          }}
          dirty={dirty}
          busy={action.busy}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <fieldset disabled={action.busy} className="flow">
              {!step ? (
                <div className="moods" role="radiogroup" aria-label="Mood">
                  {labels.map((label, i) => (
                    <label key={label}>
                      <input
                        type="radio"
                        name="mood"
                        required
                        checked={reported === i + 1}
                        onChange={() => {
                          choose(i + 1);
                          changed();
                        }}
                      />
                      <Face value={i + 1} />
                      {i + 1} · {label}
                    </label>
                  ))}
                </div>
              ) : (
                <div className="flow stack">
                  {Object.entries(details)
                    .slice(
                      ...([
                        [0, 0],
                        [0, 4],
                        [4, 7],
                        [7, 9],
                      ][step] as [number, number]),
                    )
                    .map(([k, label]) => {
                      const props = {
                        required: true,
                        value: values[k] ?? "",
                        onChange: (
                          e: React.ChangeEvent<
                            HTMLInputElement | HTMLSelectElement
                          >,
                        ) => {
                          set({ ...values, [k]: e.target.value });
                          changed();
                        },
                      };
                      return choices[k] ? (
                        <label key={k}>
                          {label}
                          <select {...props}>
                            <option value="">Choose</option>
                            {choices[k].map((v) => (
                              <option key={v}>{v}</option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <Field
                          key={k}
                          label={label}
                          type={k in limits ? "number" : "text"}
                          min={0}
                          max={limits[k]}
                          step={k === "people_met" ? 1 : "any"}
                          maxLength={500}
                          {...props}
                        />
                      );
                    })}
                </div>
              )}
            </fieldset>
            {action.warning}
            <div className="actions">
              {step > 0 ? (
                <button
                  type="button"
                  disabled={action.busy}
                  onClick={() => go(step - 1)}
                >
                  Back
                </button>
              ) : (
                !full && (
                  <button
                    type="button"
                    disabled={!reported || action.busy}
                    onClick={() => go(1)}
                  >
                    Add details
                  </button>
                )
              )}
              <Save busy={action.busy}>
                {step < 3 && (step || full)
                  ? "Continue"
                  : action.error
                    ? "Retry save"
                    : "Save mood"}
              </Save>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
export function Analysis({
  entry,
  reload,
}: {
  entry: Entry;
  reload: () => Promise<void>;
}) {
  const action = useAction();
  if (!entry.moodInput?.day_rating) return null;
  return (
    <details>
      <summary>Details and optional analysis</summary>
      {Object.entries(details).map(([k, title]) => (
        <p key={k}>
          {title} · {entry.moodInput?.[k] ?? "—"}
        </p>
      ))}
      <p>
        Analysis sends these nine answers, including your description, to
        Revibe’s prediction service on Render for a calculated score and
        suggestions.
      </p>
      <button
        disabled={action.busy}
        onClick={() =>
          action.run(async () => {
            await api("mood-track/analyze", {
              entryId: entry._id,
              consent: true,
            });
            await reload();
          })
        }
      >
        {action.busy
          ? "Analyzing…"
          : action.error
            ? "Retry analysis"
            : "Share answers and analyze"}
      </button>
      {action.warning}
    </details>
  );
}
export function History({
  data,
  reload,
}: {
  data: Summary;
  reload: () => Promise<void>;
}) {
  const [selected, pick] = useState("");
  const day = data.days.find((d) => d.date === selected) || data.days.at(-1)!;
  return (
    <article>
      <h2>Past 30 days</h2>
      <p>{data.count} of 30 days recorded · — means no entry</p>
      <div className="calendar">
        {data.days.map((d) => (
          <button
            key={d.date}
            aria-pressed={day.date === d.date}
            aria-label={d.date + " · " + d.entries.length + " entries"}
            onClick={() => pick(d.date)}
          >
            {d.date.slice(5)} {d.entries.length ? "✓" : "—"}
          </button>
        ))}
      </div>
      <h3>{day.date}</h3>
      {!day.entries.length && <p>No entry</p>}
      {day.entries.map((e) => (
        <section key={e._id}>
          <hr />
          {new Date(e.date).toLocaleTimeString([], {
            timeZone: data.zone,
          })}{" "}
          ·{" "}
          {e.reported
            ? labels[e.reported - 1] + " (" + e.reported + "/5)"
            : "No reported mood"}
          {e.note && <p>Note · {e.note}</p>}
          <p>Calculated score · {e.score ?? "—"}</p>
          {e.reccommendations?.map((r, i) => (
            <p key={i}>{r.recommendation}</p>
          ))}
          <Analysis entry={e} reload={reload} />
        </section>
      ))}
    </article>
  );
}
