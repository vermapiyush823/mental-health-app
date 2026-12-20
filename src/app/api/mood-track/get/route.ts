import { route } from "~/lib/auth";
import { summary, timezone } from "~/lib/actions/GetMoodDetails";
export const GET = route(async (b, u) =>
  summary(u.id, timezone(u.zone || b.zone), 30),
);
