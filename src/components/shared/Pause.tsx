"use client";
import { useEffect, useState } from "react";
import { PlayIcon, ClockIcon } from "@heroicons/react/24/outline";
import { Flower } from "./Iris";
import { Modal } from "./UI";
export default function Pause() {
  const [end, setEnd] = useState(0),
    [left, tick] = useState(60);
  useEffect(() => {
    if (!end) return;
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      tick(seconds);
      if (!seconds) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [end]);
  return (
    <article className="rest" id="pause">
      <span className="tag">
        <ClockIcon />1 minute
      </span>
      <h2>Room to breathe</h2>
      <button
        onClick={() => {
          tick(60);
          setEnd(Date.now() + 60000);
        }}
      >
        <PlayIcon width={19} />
        Start a pause
      </button>
      <Flower />
      {end > 0 && (
        <Modal title="A minute for yourself" close={() => setEnd(0)}>
          <div className="timer">
            <p>Breathe at your own pace.</p>
            <Flower />
            <h3 role="timer">{left ? left + " seconds left" : ""}</h3>
            <span role="status">{!left && "Pause complete"}</span>
          </div>
        </Modal>
      )}
    </article>
  );
}
