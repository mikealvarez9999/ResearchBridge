import { describe, expect, it } from "vitest";
import { z } from "zod";
import { mapUserError } from "@/lib/errors/user-messages";

describe("mapUserError (Shneiderman Error Guidelines)", () => {
  it("maps ZodError into polite, field-scoped actionable guidance without codes", () => {
    const schema = z.object({
      portfolioUrl: z.string().url(),
    });
    const parsed = schema.safeParse({ portfolioUrl: "not-a-url" });
    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    const mapped = mapUserError(parsed.error);
    expect(mapped.field).toBe("portfolioUrl");
    expect(mapped.title.length).toBeGreaterThan(0);
    expect(mapped.action.length).toBeGreaterThan(0);
    expect(mapped.title).not.toMatch(/\b[A-Z]{3,}\b/);
    expect(mapped.action).not.toMatch(/\b(422|500|23505|ERR_)\b/);
  });

  it("maps FORBIDDEN errors politely with next step", () => {
    const mapped = mapUserError({ code: "FORBIDDEN", message: "FORBIDDEN" });
    expect(mapped.title).not.toMatch(/FORBIDDEN|UNAUTHORIZED|ILLEGAL/);
    expect(mapped.action).toMatch(/role|permission|faculty|office/i);
  });

  it("maps HTTP 413 payload-too-large errors without raw status codes", () => {
    const mapped = mapUserError({ status: 413, message: "Payload Too Large" });
    expect(mapped.title).not.toMatch(/413/);
    expect(mapped.action).toMatch(/10\s*MB|smaller/i);
  });

  it("maps HTTP 429 rate-limit errors calmly without raw status codes", () => {
    const mapped = mapUserError({ status: 429, message: "Too Many Requests" });
    expect(mapped.title).not.toMatch(/429/);
    expect(mapped.action).toMatch(/moment|try again|manually/i);
  });

  it("maps unknown errors without exposing SQL codes, stack traces, or ALL-CAPS", () => {
    const mapped = mapUserError(new Error("FATAL: 23505 duplicate key value"));
    expect(mapped.title).not.toMatch(/FATAL|23505|INVALID/);
    expect(mapped.action).not.toMatch(/23505|500/);
    expect(mapped.action.length).toBeGreaterThan(10);
  });

  it("never outputs ZodError or blaming words on arbitrary inputs", () => {
    const mapped = mapUserError("SQLITE_CONSTRAINT");
    expect(mapped.title).not.toMatch(/\b(FATAL|INVALID|BAD|ILLEGAL|ERROR)\b/);
    expect(mapped.action).not.toMatch(/\b(FATAL|INVALID|BAD|ILLEGAL|ERROR)\b/);
  });
});
