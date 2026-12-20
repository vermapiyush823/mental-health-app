import { Agent, request } from "node:https";
import * as tls from "node:tls";
import { Failure, check } from "./auth";

export const decisionModel = "nvidia/nemotron-3.5-decision-8b";
export const chatModel = "nvidia/nemotron-3.5-lightning-30b-a3b";
type Endpoint = "systemone" | "chat/completions";

// Use the platform trust store alongside Node's CA bundle for managed networks.
// Scope it to NVIDIA requests without changing global TLS settings.
const certs = (
  tls as typeof tls & {
    getCACertificates?: (kind: "default" | "system") => string[];
  }
).getCACertificates;
const agent = new Agent({
  keepAlive: true,
  ca: certs ? [...certs("default"), ...certs("system")] : undefined,
});

export async function postNvidia(
  endpoint: Endpoint,
  payload: object,
  key: string,
  timeout: number,
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const req = request(
      "https://integrate.api.nvidia.com/v1/" + endpoint,
      {
        method: "POST",
        agent,
        signal: AbortSignal.timeout(timeout),
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
      },
      (res) => {
        res.on("error", reject);
        if (res.statusCode !== 200) {
          res.resume();
          reject(
            new Failure(
              res.statusCode === 429
                ? "Chat is busy. Please try again shortly."
                : "NVIDIA chat is unavailable. Please try again.",
              res.statusCode === 429 ? 429 : 502,
            ),
          );
          return;
        }
        res.setEncoding("utf8");
        let raw = "";
        res.on("data", (chunk) => {
          raw += chunk;
          if (raw.length > 256000) res.destroy(new Error("Response too large"));
        });
        res.on("end", () => {
          try {
            resolve(JSON.parse(raw));
          } catch {
            reject(new Error("Invalid reply"));
          }
        });
      },
    );
    req.on("error", reject);
    req.end(JSON.stringify(payload));
  });
}

export async function reply(
  messages: string[],
  week: string,
  key: string,
  post = postNvidia,
) {
  // Decision 8B scores a preference only. It never controls access to support.
  let style =
    "Ask whether they would like ideas or simply to be heard if unclear.";
  try {
    const decision = (await post(
      "systemone",
      {
        model: decisionModel,
        state: messages.at(-1),
        questions: {
          wants_suggestions: {
            type: "noul",
            instructions: "Does this message ask for practical suggestions?",
            criteria: {
              true: "Asks for ideas, advice, steps or an exercise.",
              false: "Wants to talk, vent, reflect, or be heard.",
            },
          },
        },
      },
      key,
      4000,
    )) as { answers?: { wants_suggestions?: { noul?: number } } };
    const score = decision?.answers?.wants_suggestions?.noul;
    if (typeof score === "number" && score >= 0 && score <= 1) {
      if (score >= 0.7) style = "Offer one practical, optional next step.";
      else if (score <= 0.3)
        style = "Listen and reflect first. Avoid unsolicited advice.";
    }
  } catch {
    // The preview service may be unavailable. Continue with a neutral tone.
  }
  const system = [
    "You are Revibe, an automated wellness companion. Respond warmly and concisely in the user's language. Use plain text.",
    "Do not diagnose, prescribe, claim to be human, or invent personal details. If immediate danger is mentioned, prioritize reaching a person and local emergency help. Never invent helplines.",
    style,
    week
      ? "The user shared these dates and scores. Reported mood is 1 to 5. Calculated scores are separate. Missing data means unknown. " +
        week
      : "",
  ]
    .filter(Boolean)
    .join(" ");
  try {
    const result = (await post(
      "chat/completions",
      {
        model: chatModel,
        messages: [
          { role: "system", content: system },
          ...messages.map((content, i) => ({
            role: i % 2 ? "assistant" : "user",
            content,
          })),
        ],
        max_tokens: 550,
        stream: false,
        chat_template_kwargs: { enable_thinking: false },
      },
      key,
      24000,
    )) as { choices?: { message?: { content?: string } }[] };
    const answer = result?.choices?.[0]?.message?.content;
    check(
      typeof answer === "string" && answer.trim() && answer.length <= 5000,
      "No reply received. Try again.",
      502,
    );
    return answer.trim();
  } catch (error) {
    if (error instanceof Failure) throw error;
    throw new Failure(
      "Chat couldn’t connect. Your message is still here.",
      503,
    );
  }
}
