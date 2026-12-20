import { limit } from "../limits";
import mongoose from "mongoose";
import Messages from "../../database/models/community_chat";
import User from "../../database/models/user";
import { route, check, field, identifier } from "../auth";
import { broadcast, stream } from "../communityChat";
const Report =
  mongoose.models.Report ||
  mongoose.model(
    "Report",
    new mongoose.Schema(
      { _id: String, messageId: String, reviewer: String, status: String },
      { timestamps: true },
    ),
  );
export function community(action: string) {
  return route(async (b, u, req) => {
    const reviewers = (process.env.REVIEWER_IDS || "")
      .split(",")
      .filter((id) => /^[a-f0-9]{24}$/.test(id));
    const reviewer = reviewers.includes(u.id);
    if (action === "sse") return stream(req);
    if (action === "get") {
      const limit = Math.min(200, Math.max(15, Number(b.limit) || 30));
      const messages = await Messages.find({ userId: { $nin: u.muted || [] } })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();
      const queue = reviewer
        ? await Report.find({ reviewer: u.id, status: "open" }).lean()
        : [];
      const flagged = await Messages.find({
        _id: { $in: queue.map((q) => q.messageId) },
      })
        .select("message")
        .lean();
      return {
        messages: messages
          .reverse()
          .map((m) => ({ ...m, own: m.userId === u.id })),
        muted: u.muted,
        reporting: !!reviewers.length,
        queue: queue.map((q) => ({
          id: q._id,
          text: flagged.find((m) => String(m._id) === q.messageId)?.message,
        })),
      };
    }
    if (action === "add") {
      await limit("community:" + u.id, 30);
      if (b.mute || b.unmute) {
        const id = identifier(b.mute || b.unmute);
        await User.updateOne(
          { _id: u.id },
          b.mute ? { $addToSet: { muted: id } } : { $pull: { muted: id } },
        );
        return;
      }
      if (b.report) {
        const id = identifier(b.report);
        check(reviewers.length && (await Messages.exists({ _id: id })));
        const receipt = id + "-" + u.id;
        await Report.updateOne(
          { _id: receipt },
          {
            $setOnInsert: {
              messageId: id,
              reviewer:
                reviewers[parseInt(id.slice(-6), 16) % reviewers.length],
              status: "open",
            },
          },
          { upsert: true },
        );
        return { receipt };
      }
      if (b.resolve) {
        check(reviewer, "Access denied.", 403);
        const ticket = await Report.findOne({
          _id: field(b.resolve),
          reviewer: u.id,
          status: "open",
        });
        check(ticket);
        if (b.remove === true)
          await Messages.deleteOne({ _id: ticket.messageId });
        ticket.status = "closed";
        await ticket.save();
      } else
        await Messages.create({
          userId: u.id,
          username: u.name,
          message: field(b.message, 1500),
        });
    } else
      check(
        (await Messages.deleteOne({ _id: identifier(b.id), userId: u.id }))
          .deletedCount,
        "Post unavailable.",
        404,
      );
    broadcast();
  });
}
