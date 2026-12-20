const { test, expect } = require("@playwright/test");
const { AxeBuilder } = require("@axe-core/playwright");
const account = () => ({
  name: "Test reader",
  gender: "Unspecified",
  age: 24,
  email: crypto.randomUUID() + "@example.test",
  password: crypto.randomUUID(),
});
async function signup(request) {
  const r = await request.post("/api/auth/signup", { data: account() });
  expect(r.status()).toBe(200);
}
test("two accounts cannot share private data or reset without proof", async ({
  browser,
  request,
}) => {
  expect((await request.get("/api/mood-track/get")).status()).toBe(401);
  await signup(request);
  const me = await (await request.post("/api/get/user", { data: {} })).json();
  expect(me.password).toBeUndefined();
  const other = await browser.newContext();
  await signup(other.request);
  for (const path of [
    "mood-track/get",
    "personal-goals/get",
    "support-network/get",
    "chat/get",
  ]) {
    expect(
      (await other.request.get("/api/" + path + "?userId=" + me._id)).status(),
    ).toBe(403);
  }
  expect(
    (
      await other.request.post("/api/update/details", {
        data: { userId: me._id },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await other.request.post("/api/auth/change-pass", {
        data: { email: me.email, password: "fictional123" },
      })
    ).status(),
  ).toBe(400);
  const b = { reported: 2, submissionId: crypto.randomUUID() };
  const results = await Promise.all(
    [1, 2].map(() =>
      request.post("/api/mood-track/add", { data: b }).then((r) => r.json()),
    ),
  );
  expect(results[0].entryId).toBeTruthy();
  expect(results[1].entryId).toBe(results[0].entryId);
  expect(
    (
      await other.request.post("/api/mood-track/add", {
        data: { ...b, entryId: results[0].entryId },
      })
    ).status(),
  ).toBe(404);
  expect(
    (await (await other.request.get("/api/mood-track/get")).json()).count,
  ).toBe(0);
  await other.close();
});
test("first visit, lost response, retry, edit and return home", async ({
  page,
}) => {
  const a = account();
  await page.goto("/sign-up");
  for (const name of Object.keys(a))
    await page
      .getByLabel(new RegExp("^" + name, "i"))
      .first()
      .fill(String(a[name]));
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByText("Skip", { exact: true }).click();
  await expect(page.getByText("No check-ins yet")).toBeVisible();
  await page.getByText("Weekly insights").click();
  await expect(page.getByText(/chart will appear/)).toBeVisible();
  const trigger = page.getByRole("button", { name: "Check in today" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("radio", { name: "2 · Low" }).check();
  const ids = [];
  await page.route("**/api/mood-track/add", async (r) => {
    ids.push(r.request().postDataJSON().submissionId);
    if (ids.length === 1) {
      await r.fetch();
      await r.abort();
    } else await r.continue();
  });
  await page.getByText("Save mood").click();
  await page.getByText("Retry save").click();
  await expect(page.getByText(/Today you chose “Low”/)).toBeVisible();
  expect(ids[0]).toBe(ids[1]);
  await page.getByText("Edit check-in").click();
  await page.getByRole("radio", { name: "4 · Good" }).check();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Save mood").click();
  await expect(page.getByText(/Today you chose “Good”/)).toBeVisible();
  await page.goto("/mood-track");
  await expect(page.getByText(/1 of 30/)).toBeVisible();
  await page.getByRole("link", { name: "Home" }).click();
  await expect(page.getByText(/1 of 7/)).toBeVisible();
});
test("Iris matrix", async ({ page }) => {
  await signup(page.request);
  const problems = [];
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ["light", "dark"]) {
      await page.goto("/");
      await page.getByRole("button", { name: "Check in today" }).waitFor();
      await page.getByLabel("Appearance").first().selectOption(theme);
      for (const path of [
        "/",
        "/mood-track",
        "/profile",
        "/community",
        "/support",
        "/resources",
        "/resources/add",
        "/sign-in",
        "/sign-up",
        "/reset-password",
      ]) {
        if (path !== "/") await page.goto(path);
        await page.getByRole("banner").waitFor();
        await expect(page.locator("html")).toHaveClass(new RegExp(theme));
        await expect(page.getByText("Loading…", { exact: true })).toHaveCount(
          0,
        );
        if (
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          )
        )
          problems.push([width, theme, path, "overflow"]);
        if (
          path === "/" ||
          path === "/sign-in" ||
          path === "/support" ||
          path === "/community"
        )
          await page.screenshot({
            path:
              "test-results/" + width + "-" + theme + path.slice(1) + ".png",
            fullPage: false,
          });
        if (width === 360) {
          const { violations } = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
            .analyze();
          for (const v of violations)
            problems.push([theme, path, v.id, v.nodes.map((n) => n.target)]);
        }
      }
    }
  }
  expect(problems).toEqual([]);
});
test("detailed check-in, contacts, goals, resources and community", async ({
  page,
}) => {
  await signup(page.request);
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await button("Check in today").click();
  await page.getByRole("radio", { name: /Okay/ }).check();
  await button("Add details").click();
  await page.getByLabel("Describe your day").fill("Fictional entry");
  for (const label of ["Water", "People met", "Exercise"])
    await page.getByLabel(label).fill("1");
  await button("Continue").click();
  for (const label of ["Sleep", "Screen time", "Time outdoors"])
    await page.getByLabel(label).fill("2");
  await button("Continue").click();
  await page.getByLabel("Stress").selectOption("Low");
  await page.getByLabel("Food quality").selectOption("Healthy");
  await button("Save mood").click();
  await expect(page.getByText("Details and optional analysis")).toBeVisible();
  await button("Create your first goal").click();
  await page.getByLabel("Your goal").fill("Fictional goal");
  await button("Save").click();
  await page.getByLabel("Fictional goal").click();
  await expect(page.getByLabel("Fictional goal")).toBeChecked();
  await button("Undo").click();
  await page.goto("/support");
  await button("Add someone").click();
  await page.getByLabel("Name").fill("Fictional contact");
  await page.getByLabel("Email").fill("test@example.test");
  await button("Save").click();
  await button("Reach out").click();
  await expect(page.getByText("Open email")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("textbox", { name: "Message" }).fill("sample");
  await button("Send message").click();
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "offline",
  );
  await expect(page.getByRole("textbox", { name: "Message" })).toHaveValue(
    "sample",
  );
  await page.goto("/resources/add");
  for (const label of ["Title", "Source", "Category", "Article body"])
    await page.getByLabel(label).fill("Example " + label);
  await button("Preview").click();
  await button("Publish").click();
  await button("Save article").click();
  await expect(button("Saved")).toBeVisible();
  await page.goto("/resources");
  await button("Saved only").click();
  await expect(page.getByText("Example Title")).toBeVisible();
  await page.goto("/community");
  await page.getByLabel("Community post").fill("Sample public post");
  await button("Post").click();
  await expect(page.getByText("Sample public post")).toBeVisible();
  await page.setViewportSize({ width: 360, height: 850 });
  await page.screenshot({ path: "test-results/community-owner.png" });
  await button("Delete post").click();
  await expect(page.getByRole("dialog")).toContainText("Sample public post");
  await button("Cancel").click();
  await expect(button("Delete post")).toBeFocused();
  await button("Delete post").click();
  await button("Delete").click();
  await expect(page.getByText("Sample public post")).toHaveCount(0);
});
test("system appearance, keyboard, draft preservation and sparse chart", async ({
  page,
}) => {
  await signup(page.request);
  await page.emulateMedia({ colorScheme: "dark" });
  let reads = 0;
  page.on("request", (r) => {
    if (r.url().includes("get-week-data")) reads++;
  });
  await page.goto("/");
  const check = page.getByRole("button", { name: "Check in today" });
  await check.waitFor();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveClass(/light/);
  await check.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(check).toBeFocused();
  await page.keyboard.press("Enter");
  await page.getByRole("radio").first().focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.getByRole("radio", { name: /2 · Low/ })).toBeChecked();
  expect(reads).toBe(1);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/1 of 7/)).toBeVisible();
  await expect(page.locator(".chart [role=img]")).toHaveCount(7);
  await expect(page.locator('.chart [aria-label*="No entry"]')).toHaveCount(6);
  await page.setViewportSize({ width: 360, height: 820 });
  await page.addStyleTag({ content: "body {font-size:200%}" });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});
test("read errors are independent, user can retry without a fabricated score", async ({
  page,
}) => {
  await signup(page.request);
  await page.route("**/api/mood-track/get-week-data**", (r) => r.abort(), {
    times: 1,
  });
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Check in today" }),
  ).toBeVisible();
  await expect(page.locator(".chart")).toHaveCount(0);
  await page.getByText("Try again").click();
  await expect(page.getByText("No check-ins yet")).toBeVisible();
  await page.getByText("Weekly insights").click();
  await expect(page.getByText(/chart will appear/)).toBeVisible();
});
test("profile, contact isolation, persistent mute and bookmarks", async ({
  page,
  browser,
}) => {
  await signup(page.request);
  const other = await browser.newContext();
  await signup(other.request);
  const api = async (request, path, data) => {
    const response = await request.post("/api/" + path, { data });
    expect(response.status()).toBe(200);
    return response.json();
  };
  const user = await api(page.request, "get/user", {});
  await api(page.request, "update/details", {
    ...user,
    zone: "Asia/Kolkata",
    phone: "",
    quietStart: "22:00",
    quietEnd: "06:00",
  });
  expect((await api(page.request, "get/user", {})).zone).toBe("Asia/Kolkata");
  await api(page.request, "support-network/add", {
    name: "Example",
    phone: "+123456789",
  });
  expect(
    (await (await other.request.get("/api/support-network/get")).json())
      .contacts,
  ).toHaveLength(0);
  await api(page.request, "community-chat/add", { message: "Muted sample" });
  await api(other.request, "community-chat/add", { mute: user._id });
  await api(page.request, "community-chat/add", {
    message: "Another muted post",
  });
  const feed = await (await other.request.get("/api/community-chat")).json();
  expect(feed.messages.some((m) => m.userId === user._id)).toBe(false);
  expect(feed.reporting).toBe(false);
  const { id } = await api(page.request, "resources/add", {
    title: "Synthetic article",
    source: "Example",
    description: "Test",
    category: "Practice",
    sections: [],
  });
  await api(page.request, "resources/bookmark", {
    resourceId: id,
    saved: true,
  });
  const article = await (
    await other.request.get("/api/resources/bookmark?resourceId=" + id)
  ).json();
  expect(article.saved).toBe(false);
  expect(article.bookmarkedBy).toBeUndefined();
  await other.close();
});
test("saving, failed and recorded states fit every theme and width", async ({
  page,
}) => {
  await signup(page.request);
  const button = (name) => page.getByRole("button", { name, exact: true });
  let recorded = false;
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    for (const theme of ["light", "dark"]) {
      await page.goto("/");
      const open = button(recorded ? "Edit check-in" : "Check in today");
      await open.waitFor();
      await page.getByLabel("Appearance").first().selectOption(theme);
      const snap = async (name) => {
        expect(
          await page.evaluate(
            () =>
              document.documentElement.scrollWidth <= innerWidth &&
              [...document.querySelectorAll("dialog")].every(
                (d) => d.scrollWidth <= d.clientWidth,
              ),
          ),
        ).toBeTruthy();
        await page.screenshot({
          path: "test-results/" + width + "-" + theme + "-" + name + ".png",
          fullPage: true,
        });
      };
      await open.click();
      await page.getByRole("radio", { name: /Okay/ }).check();
      let release;
      const pending = new Promise((resolve) => (release = resolve));
      await page.route(
        "**/api/mood-track/add",
        async (r) => {
          await pending;
          await r.fulfill({ status: 503, json: { error: "Unavailable" } });
        },
        { times: 1 },
      );
      if (recorded) page.once("dialog", (d) => d.accept());
      await button("Save mood").click();
      await button("Saving…").waitFor();
      await snap("saving");
      release();
      await button("Retry save").waitFor();
      await snap("failed");
      if (recorded) page.once("dialog", (d) => d.accept());
      await button("Retry save").click();
      await expect(page.getByText("Check-in saved")).toBeVisible();
      await expect(page.getByText(/1 of 7/)).toBeVisible();
      await snap("recorded");
      recorded = true;
    }
  }
});
test("Iris inline check-in, private note, pause and mobile navigation", async ({
  page,
}) => {
  await signup(page.request);
  await page.setViewportSize({ width: 360, height: 820 });
  await page.goto("/");
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Good · 4 of 5").click();
  await button("Add a note").click();
  await page.getByRole("textbox").fill("Private test note");
  await button("Done").click();
  await button("Save mood").click();
  await expect(page.getByText(/Today you chose “Good”/)).toBeVisible();
  await button("Start a pause").click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Trends" }).click();
  await expect(page.getByText("Note · Private test note")).toBeVisible();
  await button("More").click();
  await page.getByRole("link", { name: "Resources" }).click();
  await expect(page.getByRole("heading", { name: "Resources" })).toBeVisible();
});
test("NVIDIA chat thread, privacy controls and keyboard composer", async ({
  page,
}) => {
  await signup(page.request);
  await page.goto("/support");
  const composer = page.getByRole("textbox", { name: "Message" });
  const calls = [];
  let done;
  const gate = new Promise((resolve) => (done = resolve));
  await page.route("**/api/chat/add", async (route) => {
    calls.push(route.request().postDataJSON());
    if (calls.length === 1) await gate;
    await route.fulfill({
      json: { answer: "A synthetic reply", saved: calls.length === 2 },
    });
  });
  await page.getByText("I need to vent", { exact: true }).click();
  await expect(composer).toHaveValue("I need to vent");
  await composer.press("Enter");
  await expect(page.getByText("Writing a reply")).toBeAttached();
  await expect(
    page.getByRole("button", { name: "Send message" }),
  ).toBeDisabled();
  done();
  await expect(page.getByText("A synthetic reply")).toBeVisible();
  expect(calls[0]).toMatchObject({
    history: false,
    share: false,
    consent: true,
  });
  await page.getByRole("button", { name: "Chat settings" }).click();
  await page.getByLabel("Save new messages").check();
  await page.getByLabel("Include my past week").check();
  await page.keyboard.press("Escape");
  await composer.fill("second");
  await composer.press("Shift+Enter");
  await composer.press("End");
  await composer.press("Enter");
  await expect(page.getByText("A synthetic reply")).toHaveCount(2);
  expect(calls[1]).toMatchObject({
    history: true,
    share: true,
    messages: ["I need to vent", "A synthetic reply", "second"],
  });
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await page
      .getByLabel("Appearance")
      .first()
      .selectOption(width === 360 ? "dark" : "light");
    await page.screenshot({ path: "test-results/chat-" + width + ".png" });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "New chat" }).click();
  await expect(page.getByText("History off")).toBeVisible();
  await page.getByRole("button", { name: "Saved conversations" }).click();
  await expect(page.getByText(/No saved conversations/)).toBeVisible();
});
