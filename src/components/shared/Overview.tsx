"use client";
import Pause from "./Pause";
import { Face } from "./Iris";
import { CalendarDaysIcon, SunIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { useEffect, useState } from "react";
import { labels, localDate, Summary } from "~/lib/calendar";
import { api, device, useClock, useAction, useData } from "./UI";
import Landscape from "./Landscape";
import { Analysis, CheckIn, History } from "./Mood_Tracker";
import PersonalGoals, { Goals } from "./Personal_Goals";
import Contacts from "./Support_network";
function Chart({ week }: { week: Summary }) {
  const rows = week.days
    .slice(-7)
    .map((day) => ({ ...day, e: day.entries.at(-1) }));
  const sleeps = rows.flatMap((r) =>
    typeof r.e?.moodInput?.sleep === "number" ? [r.e.moodInput.sleep] : [],
  );
  return (
    <>
      {!week.count ? (
        <p>Your chart will appear after your first check-in.</p>
      ) : (
        <>
          <p>Self-reported mood · 1 (very low) to 5 (great)</p>
          <div className="chart">
            {rows.map(({ date, e }) => {
              const description =
                date +
                " · " +
                (e?.reported
                  ? labels[e.reported - 1] + " " + e.reported
                  : e
                    ? "No reported value"
                    : "No entry") +
                " · calculated " +
                (e?.score ?? "—");
              return (
                <div
                  key={date}
                  tabIndex={0}
                  role="img"
                  title={description}
                  aria-label={description}
                >
                  <b>{e?.reported ?? (e ? "•" : "—")}</b>
                  <span className="track">
                    <i style={{ height: (e?.reported || 0) * 20 + "%" }} />
                  </span>
                  {new Date(date).toLocaleDateString("en", {
                    weekday: "short",
                    timeZone: "UTC",
                  })}
                </div>
              );
            })}
          </div>
          <small>— No entry · • Detailed only</small>
          <p>
            Average reported mood · {week.reported?.toFixed(1) ?? "—"}
            <br />
            Average calculated score · {week.score?.toFixed(1) ?? "—"}
            <br />
            Average sleep ·{" "}
            {sleeps.length
              ? (sleeps.reduce((a, b) => a + b, 0) / sleeps.length).toFixed(1) +
                " hours"
              : "—"}
          </p>
          <details>
            <summary>View as list</summary>
            {rows.map(({ date, e }) => (
              <p key={date}>
                {date} ·{" "}
                {e
                  ? (e.reported
                      ? labels[e.reported - 1] + " " + e.reported + "/5"
                      : "No reported mood") +
                    " · Calculated " +
                    (e.score ?? "—") +
                    " · Stress " +
                    (e.moodInput?.stress_level ?? "—")
                  : "No entry"}
              </p>
            ))}
          </details>
        </>
      )}
    </>
  );
}
export default function Overview({ history = false }: { history?: boolean }) {
  const now = useClock();
  const [day, setDay] = useState(""),
    [open, show] = useState(false),
    [notice, say] = useState(""),
    [draft, setDraft] = useState(""),
    [welcome, greet] = useState(false);
  const goals = useData<Goals>("personal-goals/get"),
    action = useAction();
  const query = "?zone=" + encodeURIComponent(device()) + "&day=" + day;
  const today = useData<Summary>("mood-track/get-mood-today" + query);
  const week = useData<Summary>(
    "mood-track/" + (history ? "get" : "get-week-data") + query,
  );
  const zone = today.data?.zone || device();
  useEffect(() => {
    if (now && today.data && !open) {
      const key = localDate(now, zone);
      if (today.data.days[0].date !== key) {
        setDay(key);
        say("");
      }
    }
  }, [now, today.data, zone, open]);
  useEffect(() => {
    greet(location.search.includes("welcome=1"));
  }, []);
  const current = today.data?.days[0].date;
  const e = today.data?.latest;

  const [refreshing, refresh] = useState(false);
  const stale =
    !!today.status || refreshing || (now && current !== localDate(now, zone));
  const last = week.data?.days
    .map((d) => d.entries.at(-1))
    .reverse()
    .find((e) => e?.reccommendations?.[0]?.recommendation);
  const suggestion = last?.reccommendations?.[0]?.recommendation;
  async function reload() {
    await Promise.all([today.reload(), week.reload()]);
  }
  return (
    <>
      {welcome && (
        <article>
          <h2>Welcome to Revibe</h2>
          <div className="actions">
            <button
              onClick={() => {
                greet(false);
                window.history.replaceState(null, "", "/");
                show(true);
              }}
            >
              Check in
            </button>
            <Link href="/resources">Read resources</Link>
            <Link href="/support">Find support</Link>
            <button
              onClick={() => {
                greet(false);
                window.history.replaceState(null, "", "/");
              }}
            >
              Skip
            </button>
          </div>
        </article>
      )}

      <div className="intro">
        <div className="tag">
          <CalendarDaysIcon />
          {current &&
            new Date(current).toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
              timeZone: "UTC",
            })}
        </div>
        <h1>
          {history ? "Mood history" : now ? greeting(now, zone) : "Today"}
        </h1>
      </div>
      <section className="hero daily">
        <Landscape />
        <div>
          <div className="tag">
            <SunIcon />
            Daily check-in
          </div>
          {today.status}
          {today.data && current && (
            <>
              <h2>
                {e
                  ? e.reported
                    ? "Today you chose “" + labels[e.reported - 1] + "”"
                    : "Today’s check-in"
                  : "How are you feeling?"}
              </h2>
              {e && (
                <small>
                  Saved at{" "}
                  {new Date(e.date).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: zone,
                  })}
                  {e.score != null && " · Calculated score " + e.score}
                </small>
              )}
              <CheckIn
                key={current + ":" + e?.date}
                entry={e || undefined}
                open={open}
                show={show}
                disabled={!!stale}
                day={current}
                close={() => {
                  show(false);
                }}
                saved={() => {
                  show(false);
                  say("Check-in saved");
                  refresh(true);
                  void reload().finally(() => refresh(false));
                }}
              />
            </>
          )}
          <span role="status">{notice}</span>
        </div>
      </section>
      {history ? (
        <div className="read">
          {week.status}
          {week.data && <History data={week.data} reload={reload} />}
        </div>
      ) : (
        <div className="dashboard">
          <article className="weekly">
            {week.status}
            {week.data && <Week week={week.data} />}
          </article>
          <PersonalGoals
            query={goals}
            draft={draft}
            clear={() => setDraft("")}
          />
          <Pause />
          <div className="stack insights">
            {e?.moodInput?.day_rating && (
              <article>
                <Analysis entry={e} reload={reload} />
              </article>
            )}
            {suggestion &&
              last &&
              goals.data &&
              !goals.data.dismissed?.includes(last._id) && (
                <article>
                  <h2>A suggestion</h2>
                  <small>
                    Based on details from {localDate(last.date, zone)}
                  </small>
                  <p>{suggestion}</p>
                  <div className="actions">
                    <button onClick={() => setDraft(suggestion)}>
                      Add to goals
                    </button>
                    <button
                      onClick={() =>
                        action.run(async () => {
                          await api("personal-goals/update", {
                            dismiss: last._id,
                          });
                          await goals.reload();
                        })
                      }
                    >
                      Dismiss
                    </button>
                  </div>
                  {action.warning}
                </article>
              )}

            <Contacts compact />
          </div>
        </div>
      )}
    </>
  );
}
function greeting(now: Date, zone: string) {
  const hour = Number(
    now.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: zone,
    }),
  );
  return hour < 12
    ? "Good morning"
    : hour < 17
      ? "Good afternoon"
      : "Good evening";
}
function Week({ week }: { week: Summary }) {
  const [selected, pick] = useState("");
  const day = week.days.find((d) => d.date === selected);
  const entry = day?.entries.at(-1);
  return (
    <>
      <div className="weekrow">
        <div>
          <h2>This week</h2>
          <small>
            {week.count
              ? week.count + " of 7 days recorded"
              : "No check-ins yet"}
          </small>
        </div>
        <div className="days">
          {week.days.map((d) => {
            const date = new Date(d.date),
              e = d.entries.at(-1);
            return (
              <button
                key={d.date}
                aria-pressed={d.date === selected}
                onClick={() => pick(selected === d.date ? "" : d.date)}
              >
                {date.toLocaleDateString("en", {
                  weekday: "short",
                  timeZone: "UTC",
                })}
                <b>{date.getUTCDate()}</b>
                <span className="sr-only">
                  {" "}
                  · {d.date} ·{" "}
                  {e?.reported
                    ? labels[e.reported - 1]
                    : e
                      ? "Detailed only"
                      : "No entry"}
                </span>
                {e?.reported ? (
                  <Face value={e.reported} />
                ) : e ? (
                  "✓"
                ) : (
                  <span className="gap-marker" />
                )}
              </button>
            );
          })}
        </div>
      </div>
      {day && (
        <p role="status">
          {day.date} ·{" "}
          {entry
            ? (entry.reported
                ? labels[entry.reported - 1] + " · " + entry.reported + "/5"
                : "Detailed only") +
              (entry.score != null ? " · Calculated " + entry.score : "")
            : "No entry"}
        </p>
      )}
      <details>
        <summary>Weekly insights</summary>
        <Chart week={week} />
        <Link href="/mood-track">Explore 30 days</Link>
      </details>
    </>
  );
}
