"use client";
import { ExclamationCircleIcon } from "@heroicons/react/24/outline";
import {
  useId,
  useState,
  useEffect,
  useRef,
  useCallback,
  ReactNode,
} from "react";
export const device = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export async function api<T = any>(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
): Promise<T> {
  const response = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(35000),
  });
  const data = await response.json();
  if (!response.ok || data.success === false)
    throw Error(data.error || "Please try again.");
  return data;
}
export function useData<T>(url: string, post = false) {
  const [data, set] = useState<T>(),
    [error, fail] = useState("");
  const serial = useRef(0);
  const reload = useCallback(async () => {
    const id = ++serial.current;
    try {
      const value = await api<T>(url, post ? {} : undefined);
      if (id === serial.current) {
        set(value);
        fail("");
      }
    } catch {
      if (id === serial.current) fail("Couldn’t load this section.");
    }
  }, [url, post]);
  useEffect(() => {
    reload();
  }, [reload]);
  const status = error ? (
    <ErrorBox message={error} retry={reload} />
  ) : data === undefined ? (
    <div role="status" className="skeleton">
      Loading…
    </div>
  ) : null;
  return { data, set, reload, status };
}
export function ErrorBox({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return message ? (
    <div role="alert">
      <ExclamationCircleIcon width={20} aria-hidden="true" /> {message}{" "}
      {retry && (
        <button type="button" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  ) : null;
}
export function useAction() {
  const [error, fail] = useState(""),
    [busy, set] = useState(false),
    lock = useRef(false);
  async function run(task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    set(true);
    fail("");
    try {
      await task();
    } catch (e) {
      fail(
        e instanceof Error && e.message.length < 120
          ? e.message
          : "Unable to finish. Please try again.",
      );
    } finally {
      lock.current = false;
      set(false);
    }
  }
  return { run, busy, error, fail, warning: <ErrorBox message={error} /> };
}
export function Save({
  busy,
  children = "Save",
  pending = "Saving…",
}: {
  busy: boolean;
  children?: ReactNode;
  pending?: string;
}) {
  return (
    <button className="primary" disabled={busy} style={{ minWidth: "9rem" }}>
      {busy ? pending : children}
    </button>
  );
}
export function Modal({
  close,
  children,
  title,
  dirty = false,
  busy = false,
}: {
  close: () => void;
  children: ReactNode;
  title: string;
  dirty?: boolean;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const trigger = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => {
      dialog.close();
      trigger?.focus();
    };
  }, []);
  function dismiss() {
    if (!busy && (!dirty || confirm("Discard unsaved changes?"))) close();
  }
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      <div className="row">
        <h2>{title}</h2>
        <button disabled={busy} onClick={dismiss}>
          Close
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Field({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const id = useId();
  const [error, set] = useState("");
  return (
    <label>
      {label}
      <input
        {...props}
        aria-invalid={!!error}
        aria-describedby={error ? id : undefined}
        onInvalid={(e) => set(e.currentTarget.validationMessage)}
        onInput={() => set("")}
      />
      {error && (
        <small id={id} role="alert">
          {error}
        </small>
      )}
    </label>
  );
}
export function useClock() {
  const [now, set] = useState<Date>();
  useEffect(() => {
    const tick = () => set(new Date());
    tick();
    const timer = setInterval(tick, 15000);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, []);
  return now;
}
