"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Landscape from "./Landscape";
import { Field, Save, useAction, api } from "./UI";
export default function Auth({ mode }: { mode: string }) {
  const [step, set] = useState(mode),
    [email, mail] = useState(""),
    [show, toggle] = useState(false),
    [wait, timer] = useState(0);
  const action = useAction(),
    form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    form.current?.querySelector("input")?.focus();
  }, [step]);
  useEffect(() => {
    if (wait) {
      const id = setTimeout(() => timer(wait - 1), 1000);
      return () => clearTimeout(id);
    }
  }, [wait]);
  const title: Record<string, string> = {
    signin: "Welcome back",
    signup: "Create an account",
    otp: "Reset password",
    "verify-otp": "Check your inbox",
    "change-pass": "Choose a password",
  };
  const reset = !["signin", "signup"].includes(step);
  function submit(data: FormData, resend = false) {
    action.run(async () => {
      const next = resend ? "otp" : step;
      await api("auth/" + next, { ...Object.fromEntries(data), email });
      if (["signin", "signup", "change-pass"].includes(next))
        try {
          localStorage.setItem("revibe-session", String(Date.now()));
        } catch {}
      if (next === "otp") {
        timer(60);
        set("verify-otp");
      } else if (next === "verify-otp") set("change-pass");
      else if (next === "change-pass") location.assign("/sign-in");
      else location.assign(step === "signup" ? "/?welcome=1" : "/");
    });
  }
  return (
    <div className="auth">
      <section className="hero">
        <Landscape />
        <div>
          <h1>{title[step]}</h1>
        </div>
      </section>
      <article>
        <form
          key={step}
          ref={form}
          onSubmit={(e) => {
            e.preventDefault();
            submit(new FormData(e.currentTarget));
          }}
        >
          {step === "signup" && (
            <>
              <Field
                label="Name"
                name="name"
                autoComplete="name"
                required
                maxLength={120}
              />
              <Field
                label="Age"
                name="age"
                type="number"
                min="1"
                max="125"
                required
              />
              <Field
                label="Gender"
                name="gender"
                placeholder="Or enter Prefer not to say"
                required
              />
            </>
          )}
          {!reset || step === "otp" ? (
            <Field
              label="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => mail(e.target.value)}
              required
            />
          ) : (
            <p>
              If registered, a code was sent to {email[0]}•••@
              {email.split("@")[1]}.
            </p>
          )}
          {step === "verify-otp" ? (
            <Field
              label="Six-digit code"
              name="otp"
              inputMode="numeric"
              pattern="[0-9]{6}"
              autoComplete="one-time-code"
              required
            />
          ) : (
            step !== "otp" && (
              <>
                <Field
                  label={
                    step === "signin"
                      ? "Password"
                      : "Password (8 or more characters)"
                  }
                  name="password"
                  required
                  minLength={step === "signin" ? 1 : 8}
                  type={show ? "text" : "password"}
                  autoComplete={
                    step === "signin" ? "current-password" : "new-password"
                  }
                />
                <label className="choice">
                  <input
                    type="checkbox"
                    checked={show}
                    onChange={() => toggle(!show)}
                  />
                  Show password
                </label>
              </>
            )
          )}
          {action.warning}
          <Save busy={action.busy} pending="Please wait…">
            {
              {
                signin: "Sign in",
                signup: "Create account",
                otp: "Send code",
                "verify-otp": "Verify code",
                "change-pass": "Save password",
              }[step]
            }
          </Save>
          {reset && step !== "otp" && (
            <button
              disabled={!!wait || action.busy}
              type="button"
              onClick={() => submit(new FormData(), true)}
            >
              Resend code {wait ? "in " + wait + "s" : ""}
            </button>
          )}
        </form>
        <div className="row">
          {step === "signin" ? (
            <>
              <Link href="/reset-password">Forgot password?</Link>
              <Link href="/sign-up">Create account</Link>
            </>
          ) : (
            <Link href="/sign-in">Back to sign in</Link>
          )}
        </div>
      </article>
    </div>
  );
}
