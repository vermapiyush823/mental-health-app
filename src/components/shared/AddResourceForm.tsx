"use client";
import { useState } from "react";
import { Field, Save, api, useAction } from "./UI";
import { readImage } from "./Profile";
export default function AddResource() {
  const [image, set] = useState(""),
    [preview, show] = useState(false),
    [values, edit] = useState<Record<string, string>>({}),
    [sections, count] = useState(0);
  const [published, record] = useState("");
  const action = useAction(),
    photo = useAction();
  const blocks = Array.from({ length: sections }, (_, i) => ({
    heading: values["heading" + i],
    description: values["section" + i],
    list: values["list" + i]?.split("\n").filter(Boolean) || [],
  }));
  return (
    <article className="read">
      <h1>Add resource</h1>
      <form
        onChange={(e) => {
          const f = e.target as HTMLInputElement;
          if (f.name) edit({ ...values, [f.name]: f.value });
        }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!preview) return show(true);
          action.run(async () => {
            const result = published
              ? { id: published }
              : await api("resources/add", {
                  ...values,

                  tags: values.tags?.split(",").filter((v) => v.trim()) || [],
                  sections: blocks,
                });
            record(result.id);
            if (image)
              try {
                await api("resources/upload-image", {
                  resourceId: result.id,
                  image,
                });
              } catch {
                throw Error(
                  "Article published. The image failed to upload. Retry or open the article without it.",
                );
              }
            location.assign("/resources/me/" + result.id);
          });
        }}
      >
        <div hidden={preview}>
          <div className="stack">
            {["Title", "Source", "Category", "Tags"].map((label) => (
              <Field
                key={label}
                name={label.toLowerCase()}
                label={label}
                required={label !== "Tags"}
              />
            ))}
            <label>
              Article body
              <textarea name="description" required />
            </label>
            {blocks.map((_, i) => (
              <fieldset key={i}>
                <Field label="Heading" required name={"heading" + i} />
                <label>
                  Section
                  <textarea name={"section" + i} />
                </label>
                <label>
                  List (one item per line)
                  <textarea name={"list" + i} />
                </label>
              </fieldset>
            ))}
            <button type="button" onClick={() => count(sections + 1)}>
              Add section
            </button>
            {sections > 0 && (
              <button type="button" onClick={() => count(sections - 1)}>
                Remove last section
              </button>
            )}
            <Field
              label="Optional image"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                set("");
                if (file) photo.run(async () => set(await readImage(file)));
              }}
            />
            {photo.warning}
          </div>
        </div>
        {image && <img alt="Article preview" src={image} />}
        {preview && (
          <>
            <h2>{values.title}</h2>
            <small>
              {values.source} · {values.category}
            </small>
            <p>{values.description}</p>
            {blocks.map((b, i) => (
              <section key={i}>
                <h3>{b.heading}</h3>
                {b.description}
                <ul>
                  {b.list.map((l, j) => (
                    <li key={j}>{l}</li>
                  ))}
                </ul>
              </section>
            ))}
            <p>
              All members can read this article. Remove private details before
              publishing.
            </p>
            {published ? (
              <a href={"/resources/me/" + published}>Open article</a>
            ) : (
              <button type="button" onClick={() => show(false)}>
                Edit
              </button>
            )}
          </>
        )}
        {action.warning}
        {action.busy && <progress aria-label="Uploading article" />}
        <Save busy={action.busy || photo.busy} pending="Uploading…">
          {published ? "Retry image" : preview ? "Publish" : "Preview"}
        </Save>
      </form>
    </article>
  );
}
