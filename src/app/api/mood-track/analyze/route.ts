import { route } from "~/lib/auth";
import { analyze } from "~/lib/actions/AddMoodDetails";
export const POST = route(analyze);
