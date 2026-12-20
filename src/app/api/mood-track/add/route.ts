import { route } from "~/lib/auth";
import { count } from "~/lib/metrics";
import { save } from "~/lib/actions/AddMoodDetails";
export const POST = route(async (b, u) => {
  if (b.event === "opened") return count(b.detailed === true, "opened");
  return save(b, u);
});
