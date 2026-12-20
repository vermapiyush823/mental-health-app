"use client";
import { useState } from "react";
import { useData, api, useAction, device, Save, Field } from "./UI";
import Appearance from "./ThemeSwitcher";
export function readImage(file: File) {
  return new Promise<string>((resolve, reject) => {
    if (file.size > 2000000 || !/^image\/(png|jpeg|webp)$/.test(file.type))
      return reject(Error("Select a JPEG, PNG or WebP under 2 MB."));
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error("Image unavailable."));
    reader.readAsDataURL(file);
  });
}
function DataControls() {
  const action = useAction(),
    [category, set] = useState("Check-ins"),
    [notice, say] = useState("");
  function execute(remove: boolean) {
    if (
      remove &&
      !confirm(
        "Permanently delete all " +
          category.toLowerCase() +
          " from this account?",
      )
    )
      return;
    action.run(async () => {
      const data = await api("data", {
        category,
        confirm: remove ? category : undefined,
      });
      if (!remove) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(data, null, 2)], {
            type: "application/json",
          }),
        );
        a.download = "Revibe-" + category + ".json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }
      say(remove ? "Deleted from the active database." : "Export prepared.");
    });
  }
  return (
    <article>
      <h2>Manage your data</h2>
      <label>
        All records in
        <select
          value={category}
          onChange={(e) => {
            set(e.target.value);
            say("");
          }}
        >
          {["Check-ins", "Chats", "Goals", "Contacts", "Bookmarks"].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <p>
        Includes all your {category.toLowerCase()} in Revibe. Deletion cannot
        recall messages, provider copies, exports or backups. Community posts
        are managed separately.
      </p>
      <div className="actions">
        <button disabled={action.busy} onClick={() => execute(false)}>
          Export JSON
        </button>
        <button
          disabled={action.busy}
          className="danger"
          onClick={() => execute(true)}
        >
          Delete {category.toLowerCase()}
        </button>
      </div>
      {action.warning}
      <span role="status">{notice}</span>
    </article>
  );
}
export default function Profile() {
  const {
    data: u,
    status,
    reload,
  } = useData<Record<string, string>>("get/user", true);
  const action = useAction(),
    [notice, say] = useState("");
  return (
    <>
      <h1>Profile</h1>
      {status}
      <div className="grid">
        {u && (
          <article>
            <h2>Personal details</h2>
            <p>{u.email}</p>
            {u.image && <img width="100" alt="Profile" src={u.image} />}
            <Field
              label="Change profile photo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f)
                  action.run(async () => {
                    await api("update/image", { image: await readImage(f) });
                    await reload();
                    say("Photo saved");
                  });
              }}
            />
            <hr />
            <form
              onChange={() => say("Unsaved changes")}
              onSubmit={(e) => {
                e.preventDefault();
                const values = Object.fromEntries(
                  new FormData(e.currentTarget),
                );
                action.run(async () => {
                  await api("update/details", values);
                  say("Settings saved");
                });
              }}
            >
              {["name", "age", "gender", "location", "phone"].map((k) => (
                <Field
                  label={k[0].toUpperCase() + k.slice(1)}
                  name={k}
                  key={k}
                  defaultValue={u[k] || ""}
                  required={!["location", "phone"].includes(k)}
                  type={k === "age" ? "number" : k === "phone" ? "tel" : "text"}
                  placeholder={k === "phone" ? "Add your phone number" : ""}
                />
              ))}
              <Field
                label="Time zone"
                list="zones"
                name="zone"
                defaultValue={u.zone || device()}
                required
              />
              <datalist id="zones">
                {Intl.supportedValuesOf("timeZone").map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </datalist>
              <h2>Reminders</h2>
              <label>
                Check-in confirmation
                <select
                  name="notificationPreference"
                  defaultValue={
                    u.notificationPreference === "email" ? "email" : "none"
                  }
                >
                  <option value="none">Off</option>
                  <option value="email">Email without answers</option>
                </select>
              </label>
              <Field
                label="Goal quiet hours from"
                name="quietStart"
                type="time"
                defaultValue={u.quietStart}
              />
              <Field
                label="Until"
                name="quietEnd"
                type="time"
                defaultValue={u.quietEnd}
              />
              {action.warning}
              <Save busy={action.busy} />
              <span role="status">{notice}</span>
            </form>
          </article>
        )}
        <aside>
          <article>
            <h2>Appearance</h2>
            <Appearance />
            <h2>Privacy</h2>
            <p>
              Chat history and weekly sharing start off. Choose them separately
              in Support. Check-ins stay in your account until deleted.
            </p>
          </article>
          <DataControls />
        </aside>
      </div>
    </>
  );
}
