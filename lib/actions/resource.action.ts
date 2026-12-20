import Resource from "../../database/models/resource";
import { route, field, identifier, check } from "../auth";
import { imageData } from "./account";
function list(v: unknown) {
  check(Array.isArray(v) && v.length <= 40);
  return v.map((item) => field(item, 300));
}
export function resources(action: string) {
  return route(async (b, u) => {
    if (action === "add") {
      const description = field(b.description, 40000);
      check(Array.isArray(b.sections) && b.sections.length <= 30);
      const sections = b.sections.map((s) => ({
        heading: field(s.heading),
        description: field(s.description, 12000, true),
        list: list(s.list || []),
      }));
      const words = [description, ...sections.map((s) => s.description)]
        .join(" ")
        .split(/\s+/).length;
      const doc = await Resource.create({
        author: u.id,
        title: field(b.title, 200),
        description,
        sections,
        source: field(b.source, 200),
        category: field(b.category),
        timeToRead: Math.ceil(words / 220) + " min read",
        tags: list(b.tags || []),
        imageUrl: b.image ? imageData(b.image) : undefined,
      });
      return { id: doc.id };
    }
    const all = action === "get";
    const id = all ? undefined : identifier(b.resourceId);
    if (action === "upload-image") {
      check(
        (
          await Resource.updateOne(
            { _id: id, author: u.id },
            { $set: { imageUrl: imageData(b.image) } },
          )
        ).matchedCount,
        "Unable to update image.",
        403,
      );
      return;
    }
    if (action === "bookmark" && typeof b.saved === "boolean") {
      check(
        (
          await Resource.updateOne(
            { _id: id },
            b.saved
              ? { $addToSet: { bookmarkedBy: u.id } }
              : { $pull: { bookmarkedBy: u.id } },
          )
        ).matchedCount,
      );
      return;
    }
    const docs = await Resource.find(all ? {} : { _id: id })
      .select(all ? "-imageUrl -sections -relatedArticles -description" : "")
      .sort({ createdAt: -1 })
      .lean();
    const result = docs.map(({ bookmarkedBy, author, ...r }) => ({
      ...r,
      saved: bookmarkedBy?.includes(u.id) || false,
      own: author === u.id,
    }));
    if (all) return result;
    check(result.length, "This article is unavailable.", 404);
    return result[0];
  });
}
