import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import User from "../database/models/user";
import {
  connectToDatabase,
  DatabaseUnavailable,
  databaseFailure,
} from "./mongoose";
export class Failure extends Error {
  constructor(
    message = "Check your entries.",
    readonly status = 400,
  ) {
    super(message);
  }
}
export function check(
  value: unknown,
  message?: string,
  status?: number,
): asserts value {
  if (!value) throw new Failure(message, status);
}
export function field(value: unknown, max = 120, optional = false) {
  if (optional && (value == null || value === "")) return "";
  check(typeof value === "string" && value.trim() && value.length <= max);
  return value.trim();
}
export function identifier(value: unknown) {
  const id = field(value, 24);
  check(/^[a-f0-9]{24}$/.test(id));
  return id;
}
export function secret() {
  const key = process.env.JWT_SECRET;
  if (!key || key.length < 32)
    throw new Failure(
      process.env.NODE_ENV === "development"
        ? "Set JWT_SECRET to at least 32 characters in your development environment."
        : "Authentication unavailable.",
      503,
    );
  return key;
}
export async function issue(id: string, version: number) {
  const token = jwt.sign({ id, version }, secret(), {
    expiresIn: "1d",
    audience: "revibe",
  });
  (await cookies()).set("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 86400,
    path: "/",
  });
}
export async function account() {
  const token = (await cookies()).get("token")?.value;
  if (!token) return null;
  const key = secret();
  let claims;
  try {
    claims = jwt.verify(token, key, {
      algorithms: ["HS256"],
      audience: "revibe",
    }) as jwt.JwtPayload;
  } catch {
    return null;
  }
  await connectToDatabase();
  const id = identifier(claims.id);
  const u = await User.findById(id)
    .select("-password -resetHash -image -moodScore")
    .exec()
    .catch((error: unknown) => {
      throw databaseFailure(error);
    });
  return u && (u.sessionVersion ?? 0) === claims.version ? u : null;
}
export type Body = Record<string, any>;
export function route(
  handler: (b: Body, u: any, req: Request) => Promise<unknown>,
  open = false,
) {
  return async (req: Request) => {
    const headers = { "Cache-Control": "private, no-store" };
    try {
      const url = new URL(req.url);
      const origin = req.headers.get("origin");
      if (req.method !== "GET")
        check(
          (!origin ||
            (origin !== "null" &&
              new URL(origin).host === req.headers.get("host"))) &&
            req.headers.get("content-type")?.startsWith("application/json"),
          "Request rejected.",
          403,
        );
      const user = open ? null : await account();
      check(open || user, "Please sign in again.", 401);
      check(
        Number(req.headers.get("content-length")) <= 3000000,
        "File too large.",
        413,
      );
      const b =
        req.method === "GET"
          ? Object.fromEntries(url.searchParams)
          : await req.json().catch(() => null);
      check(b && typeof b === "object" && !Array.isArray(b));
      if (!open)
        check(
          [b.userId, url.searchParams.get("userId")].every(
            (v) => v == null || v === user.id,
          ),
          "Access denied.",
          403,
        );
      const result = await handler(b, user, req);
      return result instanceof Response
        ? result
        : Response.json(result ?? { success: true }, { headers });
    } catch (e) {
      if (e instanceof DatabaseUnavailable)
        return Response.json(
          { error: e.publicMessage },
          { status: 503, headers: { ...headers, "Retry-After": "5" } },
        );
      const known = e instanceof Failure;
      return Response.json(
        { error: known ? e.message : "Request failed. Please try again." },
        { status: known ? e.status : 503, headers },
      );
    }
  };
}
