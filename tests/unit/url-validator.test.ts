import { describe, expect, it } from "vitest";
import { validateSafeHttpsUrl } from "@/lib/validators/url";

describe("validateSafeHttpsUrl", () => {
  it.each([
    "javascript:alert(1)",
    "http://example.com",
    "data:text/html,<script>alert(1)</script>",
    "",
    "   ",
    "not a valid url",
    "https://user:pass@example.com/private",
  ])("rejects unsafe or malformed URL %j with a polite Shneiderman message", (raw) => {
    const result = validateSafeHttpsUrl(raw);
    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.message.length).toBeGreaterThan(10);
    expect(result.message).not.toMatch(/\b(FATAL|INVALID|BAD|ILLEGAL|ERROR)\b/);
    expect(result.message).not.toMatch(/\b(400|422|500|ERR_)\b/);
  });

  it("accepts valid https URLs and returns normalized url and host", () => {
    const drive = validateSafeHttpsUrl("https://drive.google.com/file/d/123/view");
    expect(drive).toEqual({
      ok: true,
      url: "https://drive.google.com/file/d/123/view",
      host: "drive.google.com",
    });

    const github = validateSafeHttpsUrl("  https://github.com/user/repo  ");
    expect(github).toEqual({
      ok: true,
      url: "https://github.com/user/repo",
      host: "github.com",
    });
  });
});
