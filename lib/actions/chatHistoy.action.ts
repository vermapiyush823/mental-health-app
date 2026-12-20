import { limit } from "../limits";
import { reply, postNvidia } from "../nvidia";
import Chat from "../../database/models/chat_history";
import { route, field, check } from "../auth";
import { summary, timezone } from "./GetMoodDetails";
import { Summary } from "../calendar";
export function context(week?: Summary) {
  return week
    ? JSON.stringify(
        week.days.map((d) => {
          const e = d.entries.at(-1);
          return { date: d.date, reported: e?.reported, calculated: e?.score };
        }),
      )
    : "";
}
export const history = route(async (_, u) =>
  (await Chat.find({ userId: u.id }).lean()).flatMap((d) => d.chat).reverse(),
);
export const ask = route(async (b, u) => {
  check(
    b.consent === true && Array.isArray(b.messages) && b.messages.length <= 21,
  );
  const messages: string[] = b.messages.map((m: unknown) => field(m, 5000));
  check(messages.length % 2 === 1);
  const key = process.env.NVIDIA_API_KEY?.trim();
  check(key, "Automated support is currently offline.", 503);
  await limit("chat:" + u.id, 12);
  const week =
    b.share === true
      ? await summary(u.id, timezone(u.zone || b.zone))
      : undefined;
  const answer = await reply(messages, context(week), key, postNvidia);
  let saved = false;
  if (b.history === true) {
    const chatId = field(b.chatId, 64),
      userId = u.id,
      date = new Date();
    try {
      const current = await Chat.findOne({ userId, "chat.chatId": chatId });
      if (current)
        await Chat.updateOne(
          { userId, "chat.chatId": chatId },
          {
            $push: {
              "chat.$.userMessage": messages.at(-1),
              "chat.$.chatbotMessage": answer,
            },
          },
        );
      else
        await Chat.create({
          userId,
          chat: [
            {
              chatId,
              date,
              time: date.toISOString(),
              userMessage: [messages.at(-1)],
              chatbotMessage: [answer],
            },
          ],
        });
      saved = true;
    } catch {}
  }
  return { answer, saved };
});
