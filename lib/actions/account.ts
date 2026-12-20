import User from "../../database/models/user";
import Mood from "../../database/models/mood";
import Chat from "../../database/models/chat_history";
import Resource from "../../database/models/resource";
import { route, check, field, identifier } from "../auth";
import { identity, address } from "./auth/auth.actions";
import { timezone } from "./GetMoodDetails";
import { localDate } from "../calendar";
export function imageData(value: unknown) {
  const data = field(value, 2800000);
  check(
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(data),
    "Choose a PNG, JPEG or WebP under 2 MB.",
  );
  return data;
}
function time(v: unknown) {
  const t = field(v, 5, true);
  check(!t || /^([01]\d|2[0-3]):[0-5]\d$/.test(t));
  return t;
}
export function settings(action: string) {
  return route(async (b, u) => {
    const userId = u.id;
    const update = async (change: object) => {
      check(
        (await User.updateOne({ _id: userId }, change)).matchedCount,
        "Account unavailable.",
        404,
      );
    };
    switch (action) {
      case "get/user":
        return User.findById(userId).select(
          "name email gender phone location age notificationPreference zone quietStart quietEnd image",
        );
      case "get/user-image":
        return User.findById(userId).select("image");
      case "update/image":
        return update({ image: imageData(b.image) });
      case "update/details": {
        const { notificationPreference } = b;
        check(["email", "none"].includes(notificationPreference));
        return update({
          ...identity(b),
          location: field(b.location, 120, true),
          phone: field(b.phone, 30, true),
          notificationPreference,
          zone: timezone(b.zone),
          quietStart: time(b.quietStart),
          quietEnd: time(b.quietEnd),
        });
      }
      case "support-network/get":
        return { contacts: u.supportMembers, pinned: u.pinned };
      case "support-network/delete":
        return update({ $pull: { supportMembers: { _id: identifier(b.id) } } });
      case "support-network/add":
      case "support-network/update": {
        if (b.pin) {
          check(u.supportMembers.id(identifier(b.pin)));
          return update({ pinned: b.pin });
        }
        const phone = field(b.phone, 30, true),
          email = b.email ? address(b.email) : "";
        check(
          (phone || email) && (!phone || /^\+?[\d ()-]{4,30}$/.test(phone)),
          "Enter an email or valid phone number.",
        );
        const contact = { name: field(b.name), phone, email };
        if (action.endsWith("add"))
          return update({ $push: { supportMembers: contact } });
        const _id = identifier(b.id);
        check(
          (
            await User.updateOne(
              { _id: userId, "supportMembers._id": _id },
              { $set: { "supportMembers.$": { ...contact, _id } } },
            )
          ).matchedCount,
        );
        return;
      }
      case "personal-goals/get":
        return {
          goals: u.personalGoals,
          dismissed: u.dismissed,
          zone: u.zone,
          start: u.quietStart,
          end: u.quietEnd,
        };
      case "personal-goals/delete":
        return update({ $pull: { personalGoals: { _id: identifier(b.id) } } });
      case "personal-goals/add":
        return update({
          $push: {
            personalGoals: {
              id: crypto.randomUUID(),
              description: field(b.description, 1000),
              daily: b.daily === true,
              reminder: time(b.reminder),
            },
          },
        });
      case "personal-goals/update": {
        if (b.dismiss)
          return update({ $addToSet: { dismissed: identifier(b.dismiss) } });
        const id = identifier(b.id);
        const changes: Record<string, unknown> = {};
        if (typeof b.completed === "boolean") {
          changes["personalGoals.$.completed"] = b.completed;
          changes["personalGoals.$.completedDay"] = b.completed
            ? localDate(new Date(), timezone(u.zone || b.zone))
            : "";
        } else if (typeof b.paused === "boolean")
          changes["personalGoals.$.paused"] = b.paused;
        else {
          changes["personalGoals.$.description"] = field(b.description, 1000);
          changes["personalGoals.$.daily"] = b.daily === true;
          changes["personalGoals.$.reminder"] = time(b.reminder);
        }
        check(
          (
            await User.updateOne(
              { _id: userId, "personalGoals._id": id },
              { $set: changes },
            )
          ).matchedCount,
        );
        return;
      }
      case "data": {
        const category = field(b.category);
        const remove = b.confirm === category;
        switch (category) {
          case "Check-ins":
            if (remove) {
              await Mood.deleteMany({ userId });
              return update({ moodScore: [], dismissed: [] });
            }
            return {
              entries: await Mood.find({ userId }),
              legacy: (await User.findById(userId).select("moodScore"))
                .moodScore,
            };
          case "Chats":
            if (remove) {
              await Chat.deleteMany({ userId });
              return;
            }
            return Chat.find({ userId });
          case "Contacts":
            return remove
              ? update({ supportMembers: [], pinned: "" })
              : u.supportMembers;
          case "Goals":
            return remove ? update({ personalGoals: [] }) : u.personalGoals;
          case "Bookmarks":
            if (remove) {
              await Resource.updateMany(
                { bookmarkedBy: userId },
                { $pull: { bookmarkedBy: userId } },
              );
              return;
            }
            return Resource.find({ bookmarkedBy: userId }).select("title");
        }
      }
    }
    check(false);
  });
}
