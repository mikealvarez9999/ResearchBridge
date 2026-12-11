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

function normalizeUrlCandidate(raw: string): { ok: true; parsed: URL } | { ok: false } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false };
  const hasScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { ok: false };
    }
    if (parsed.username || parsed.password || !parsed.hostname) {
      return { ok: false };
    }
    return { ok: true, parsed };
  } catch {
    return { ok: false };
  }
}

/**
 * Validates that a link points to GitHub (`github.com` / `www.github.com` / `gist.github.com`).
 */
export function validateGitHubUrl(raw: string): SafeHttpsUrlResult {
  const res = normalizeUrlCandidate(raw);
  if (!res.ok) {
    return {
      ok: false,
      message: "Enter a GitHub link (for example, https://github.com/username).",
    };
  }
  const host = res.parsed.hostname.toLowerCase();
  const isGitHubHost =
    host === "github.com" || host === "www.github.com" || host === "gist.github.com";
  const hasPath = res.parsed.pathname.replace(/\//g, "").length > 0;
  if (!isGitHubHost || !hasPath) {
    return {
      ok: false,
      message: "Enter a valid GitHub link (for example, https://github.com/username).",
    };
  }
  return {
    ok: true,
    url: `https://${res.parsed.host}${res.parsed.pathname}${res.parsed.search}`,
    host,
  };
}

/**
 * Validates that a link points to LinkedIn (`linkedin.com` or `*.linkedin.com`).
 */
export function validateLinkedInUrl(raw: string): SafeHttpsUrlResult {
  const res = normalizeUrlCandidate(raw);
  if (!res.ok) {
    return {
      ok: false,
      message: "Enter a LinkedIn link (for example, https://linkedin.com/in/username).",
    };
  }
  const host = res.parsed.hostname.toLowerCase();
  const isLinkedInHost = host === "linkedin.com" || host.endsWith(".linkedin.com");
  const hasPath = res.parsed.pathname.replace(/\//g, "").length > 0;
  if (!isLinkedInHost || !hasPath) {
    return {
      ok: false,
      message: "Enter a valid LinkedIn link (for example, https://linkedin.com/in/username).",
    };
  }
  return {
    ok: true,
    url: `https://${res.parsed.host}${res.parsed.pathname}${res.parsed.search}`,
    host,
  };
}
