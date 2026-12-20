"use client";
import Link from "next/link";
import { useState } from "react";
import { api, useAction, useData, Modal, Field, Save } from "./UI";
type Contact = { _id: string; name: string; phone: string; email: string };
export default function Contacts({ compact = false }: { compact?: boolean }) {
  const { data, status, reload } = useData<{
    contacts: Contact[];
    pinned?: string;
  }>("support-network/get");
  const action = useAction(),
    [edit, set] = useState<Partial<Contact>>(),
    [selected, pick] = useState<Contact>(),
    [message, write] = useState("Could we talk when you have a moment?"),
    [dirty, mark] = useState(false);
  function change(path: string, body: object, method = "POST") {
    action.run(async () => {
      await api("support-network/" + path, body, method);
      set(undefined);
      mark(false);
      await reload();
    });
  }
  const contacts = [...(data?.contacts || [])].sort(
    (a, b) => Number(b._id === data?.pinned) - Number(a._id === data?.pinned),
  );
  return (
    <article id="people">
      <h2>{compact ? "Reach a person" : "Your people"}</h2>
      {status}
      {data && !contacts.length && <p>Keep someone you trust close at hand.</p>}
      {contacts.slice(0, compact ? 1 : undefined).map((c) => (
        <section key={c._id}>
          <h3>
            {data?.pinned === c._id && "Pinned · "}
            {c.name}
          </h3>
          <p>
            {c.phone} {c.email}
          </p>
          <div className="actions">
            <button onClick={() => pick(c)}>Reach out</button>
            {!compact && (
              <>
                <button onClick={() => change("update", { pin: c._id }, "PUT")}>
                  Pin
                </button>
                <button onClick={() => set(c)}>Edit</button>
                <button
                  onClick={() =>
                    confirm("Remove contact?") &&
                    change("delete", { id: c._id }, "DELETE")
                  }
                >
                  Remove
                </button>
              </>
            )}
          </div>
          <hr />
        </section>
      ))}
      {compact ? (
        <Link href="/support#people">
          {contacts.length ? "Manage contacts" : "Add someone"}
        </Link>
      ) : (
        <button onClick={() => set({})}>Add someone</button>
      )}
      {!edit && action.warning}
      {edit && (
        <Modal
          dirty={dirty}
          busy={action.busy}
          title="Contact"
          close={() => {
            set(undefined);
            mark(false);
          }}
        >
          <form
            onChange={() => mark(true)}
            onSubmit={(e) => {
              e.preventDefault();
              change(
                edit._id ? "update" : "add",
                {
                  id: edit._id,
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                },
                edit._id ? "PUT" : "POST",
              );
            }}
          >
            <Field label="Name" name="name" required defaultValue={edit.name} />
            <Field
              label="Phone"
              type="tel"
              name="phone"
              defaultValue={edit.phone}
            />
            <Field
              label="Email"
              type="email"
              name="email"
              defaultValue={edit.email}
            />
            {action.warning}
            <Save busy={action.busy} />
          </form>
        </Modal>
      )}
      {selected && (
        <Modal title={"Reach " + selected.name} close={() => pick(undefined)}>
          <label>
            Preview message
            <textarea value={message} onChange={(e) => write(e.target.value)} />
          </label>
          <p>Review and send in your preferred app.</p>
          <div className="actions">
            {selected.phone && (
              <>
                <a href={"tel:" + selected.phone}>Call</a>
                <a
                  href={
                    "sms:" +
                    selected.phone +
                    "?body=" +
                    encodeURIComponent(message)
                  }
                >
                  Open texts
                </a>
              </>
            )}
            {selected.email && (
              <a
                href={
                  "mailto:" +
                  encodeURIComponent(selected.email) +
                  "?body=" +
                  encodeURIComponent(message)
                }
              >
                Open email
              </a>
            )}
          </div>
        </Modal>
      )}
    </article>
  );
}
