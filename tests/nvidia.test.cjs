const test = require("node:test"),
  assert = require("node:assert/strict");
const { reply, decisionModel, chatModel } = require("../lib/nvidia");
test("only the latest message goes to Decision 8B, with conversation roles preserved for Lightning", async () => {
  const calls = [];
  const answer = await reply(
    ["first", "prior reply", "last"],
    "weekly scores",
    "synthetic",
    async (path, payload) => {
      calls.push(payload);
      return path === "systemone"
        ? { answers: { wants_suggestions: { noul: 0.1 } } }
        : {
            choices: [
              {
                message: { content: "  hello  ", reasoning_content: "private" },
              },
            ],
          };
    },
  );
  assert.equal(answer, "hello");
  assert.equal(calls[0].model, decisionModel);
  assert.equal(calls[0].state, "last");
  assert.equal(calls[0].questions.wants_suggestions.type, "noul");
  assert.ok(!JSON.stringify(calls[0]).includes("weekly scores"));
  assert.equal(calls[1].model, chatModel);
  assert.match(calls[1].messages[0].content, /Listen and reflect/);
  assert.deepEqual(
    calls[1].messages.map((m) => m.role),
    ["system", "user", "assistant", "user"],
  );
});
test("a degraded decision endpoint does not prevent a conversation", async () => {
  const answer = await reply(["hello"], "", "synthetic", async (path) => {
    if (path === "systemone") throw Error("DEGRADED");
    return { choices: [{ message: { content: "Reply" } }] };
  });
  assert.equal(answer, "Reply");
});
test("provider failures cannot expose upstream details", async () => {
  await assert.rejects(
    () =>
      reply(["hello"], "", "synthetic", async () => {
        throw Error("sensitive upstream response");
      }),
    (e) => e.status === 503 && !e.message.includes("sensitive"),
  );
  await assert.rejects(
    () => reply(["hello"], "", "synthetic", async () => ({ choices: [] })),
    (e) => e.status === 502,
  );
});
