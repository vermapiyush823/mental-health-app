import { limit } from "../../limits";
import { randomInt, randomUUID, createHmac } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { route, field, check, issue, secret } from "../../auth";
import { connectToDatabase } from "../../mongoose";
import User from "../../../database/models/user";
import { sendEmail } from "../../notifications/email.service";
const digest = (s: string) =>
  createHmac("sha256", process.env.JWT_SECRET!).update(s).digest("hex");
export function address(v: unknown) {
  const email = field(v, 254).toLowerCase();
  check(
    /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email),
    "Check the email address.",
  );
  return email;
}
export function identity(b: Record<string, unknown>) {
  const age = Number(b.age);
  check(Number.isInteger(age) && age > 0 && age <= 125, "Check your age.");
  return { name: field(b.name), age, gender: field(b.gender, 60) };
}
export function auth(action: string) {
  return route(async (b) => {
    const jar = await cookies();
    if (action === "logout") {
      jar.delete("token");
      jar.delete("user_id");
      jar.delete("reset");
      return;
    }
    const email = address(b.email);
    secret();
    await connectToDatabase();
    await limit(action + ":" + email, action === "otp" ? 4 : 12, 10);
    const filter = { email };
    const lookup = () =>
      User.findOne(filter).collation({ locale: "en", strength: 2 });
    if (action === "otp") {
      check(
        process.env.EMAIL && process.env.PASS,
        "Password recovery is unavailable.",
        503,
      );
      const code = String(randomInt(100000, 1000000));
      const user = await User.findOneAndUpdate(
        {
          email,
          $or: [
            { resetAfter: { $exists: false } },
            { resetAfter: { $lte: new Date() } },
          ],
        },
        {
          $set: {
            resetHash: digest(code),
            resetAttempts: 0,
            resetUntil: new Date(Date.now() + 600000),
            resetAfter: new Date(Date.now() + 60000),
          },
        },
      ).collation({ locale: "en", strength: 2 });
      if (user)
        await sendEmail(
          user.email,
          "Your verification code is " + code + ". It expires in ten minutes.",
        );
      return;
    }
    const valid = { email, resetUntil: { $gt: new Date() } };
    const expired = "Incorrect or expired code. Request a fresh code.";
    if (action === "verify-otp") {
      const code = field(b.otp, 6);
      check(/^\d{6}$/.test(code), expired);
      const user = await User.findOneAndUpdate(
        { ...valid, resetAttempts: { $lt: 5 } },
        { $inc: { resetAttempts: 1 } },
      ).collation({ locale: "en", strength: 2 });
      check(user && user.resetHash === digest(code), expired);
      const proof = randomUUID();
      check(
        (
          await User.updateOne(
            { _id: user._id, resetHash: user.resetHash },
            { $set: { resetHash: digest(proof) } },
          )
        ).matchedCount,
        expired,
      );
      jar.set("reset", proof, {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.NODE_ENV === "production",
        maxAge: 600,
        path: "/",
      });
      return;
    }
    const password = b.password;
    check(
      typeof password === "string" &&
        password.length > 0 &&
        password.length <= 512,
    );
    if (action !== "signin")
      check(
        password.length >= 8 && Buffer.byteLength(password) <= 72,
        "Use at least 8 characters and at most 72 bytes.",
      );
    if (action === "change-pass") {
      const proof = jar.get("reset")?.value;
      check(proof, expired);
      const changed = await User.updateOne(
        { ...valid, resetHash: digest(proof) },
        {
          $set: { password: await bcrypt.hash(password, 12) },
          $inc: { sessionVersion: 1 },
          $unset: { resetHash: 1, resetUntil: 1 },
        },
      ).collation({ locale: "en", strength: 2 });
      check(changed.matchedCount, expired);
      jar.delete("reset");
      return;
    }
    let user = await lookup();
    if (action === "signup") {
      check(!user, "Unable to create account. Try signing in.");
      user = await User.create({
        ...identity(b),
        email,
        password: await bcrypt.hash(password, 12),
        notificationPreference: "none",
      });
    } else
      check(
        user && (await bcrypt.compare(password, user.password)),
        "Check your email and password.",
        401,
      );
    await issue(user.id, user.sessionVersion ?? 0);
  }, true);
}
