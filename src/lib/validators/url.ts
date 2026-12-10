export type SafeHttpsUrlResult =
  | { ok: true; url: string; host: string }
  | { ok: false; message: string };

/**
 * Validates that a user-supplied URL is a well-formed, credential-free https:// link.
 * Returns polite, actionable Shneiderman-compliant copy on failure.
 */
export function validateSafeHttpsUrl(raw: string): SafeHttpsUrlResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ok: false,
      message: "Enter a web link starting with https:// (for example, https://drive.google.com/...).",
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      message:
        "Enter a complete web link starting with https:// (for example, https://github.com/username/repo).",
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      ok: false,
      message: "Use a secure link that starts with https:// rather than http:// or another protocol.",
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      message: "Remove any username or password from the web link and enter a direct https:// address.",
    };
  }

  if (!parsed.hostname) {
    return {
      ok: false,
      message: "Enter a complete web link with a valid domain name starting with https://.",
    };
  }

  return {
    ok: true,
    url: parsed.toString(),
    host: parsed.hostname,
  };
}
