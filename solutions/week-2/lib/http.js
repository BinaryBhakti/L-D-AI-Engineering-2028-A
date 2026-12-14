import { z, ZodError } from "zod";

export const text = (max) => z.string().trim().min(1).max(max);
export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID");

export function fail(status, message) {
  throw Object.assign(new Error(message), { status, expose: true });
}

export function errorHandler(error, _req, res, _next) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      error: "Invalid request fields.",
      fields: error.issues.map((issue) => issue.path.join(".") || "body"),
    });
  }
  // fail() and the Express JSON parser both set expose for messages that are safe to return.
  if (error.expose) return res.status(error.status).json({ error: error.message });
  console.error("[server]", error.name);
  res.status(500).json({ error: "Server error" });
}
