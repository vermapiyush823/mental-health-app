import { hasExtraDelimiter } from "./database-url";
import mongoose from "mongoose";

const diagnostics = {
  missing: "Set DATABASE_URL in the development environment.",
  dns: "MongoDB hostname lookup failed. Check the Atlas cluster status, the hostname in DATABASE_URL and your DNS connection.",
  credentials:
    "MongoDB rejected authentication. Check the database user and authentication database.",
  delimiter: "Encode @ inside the DATABASE_URL username or password as %40.",
  format: "Check the connection string format in DATABASE_URL.",
  connection:
    "MongoDB is unreachable. Check the database service and network access.",
};

export class DatabaseUnavailable extends Error {
  constructor(readonly reason: keyof typeof diagnostics) {
    super("Database unavailable");
  }
  get publicMessage() {
    return process.env.NODE_ENV === "development"
      ? diagnostics[this.reason]
      : "Revibe can’t reach the database right now. Please try again shortly.";
  }
}

export function databaseFailure(error: unknown): DatabaseUnavailable {
  if (error instanceof DatabaseUnavailable) return error;
  const { code, name } = (error ?? {}) as {
    code?: string | number;
    name?: string;
  };
  if (code === "ENOTFOUND" || code === "ENODATA" || code === "EAI_AGAIN")
    return new DatabaseUnavailable("dns");
  if (code === 18 || code === 8000)
    return new DatabaseUnavailable("credentials");
  if (
    name === "MongoParseError" ||
    (name === "TypeError" && code === "ERR_INVALID_URL")
  )
    return new DatabaseUnavailable("format");
  return new DatabaseUnavailable("connection");
}

let pending: Promise<typeof mongoose> | undefined;
export async function connectToDatabase() {
  if (mongoose.connection.readyState === 1) return;
  const url = process.env.DATABASE_URL;
  if (!url) throw new DatabaseUnavailable("missing");
  if (hasExtraDelimiter(url)) throw new DatabaseUnavailable("delimiter");
  pending ??= mongoose
    .connect(url, {
      dbName: "ReVibe",
      serverSelectionTimeoutMS: 5000,
    })
    .catch((error: unknown) => {
      throw databaseFailure(error);
    })
    .finally(() => {
      pending = undefined;
    });
  await pending;
}
