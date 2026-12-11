import { ZodError } from "zod";

export interface UserErrorMessage {
  title: string;
  action: string;
  field?: string;
}

interface ErrorLike {
  code?: unknown;
  status?: unknown;
  statusCode?: unknown;
  message?: unknown;
  field?: unknown;
}

function sanitizeCopy(text: string): string {
  return text
    .replace(/\b(FATAL|INVALID|BAD REQUEST|ILLEGAL|UNAUTHORIZED|FORBIDDEN|ERROR)\b/gi, "issue")
    .replace(/\b(400|401|403|404|409|413|422|429|500|502|503|23505|23503|23502)\b/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function mapZodError(error: ZodError): UserErrorMessage {
  const issue = error.issues[0];
  const rawField = issue?.path?.[0];
  const field = typeof rawField === "string" || typeof rawField === "number" ? String(rawField) : undefined;
  const msg = issue?.message ?? "";

  if (field && /url|link|cv|portfolio|github|linkedin|report/i.test(field)) {
    return {
      title: "Check this web link",
      action: "Enter a full link starting with https:// (for example, https://drive.google.com/...).",
      field,
    };
  }

  if (field && /email/i.test(field)) {
    return {
      title: "Check this email address",
      action: "Enter a valid @iub.edu.bd institutional email address.",
      field,
    };
  }

  if (issue?.code === "too_small") {
    return {
      title: "A bit more detail is needed",
      action: sanitizeCopy(msg) || "Fill in the required details before continuing.",
      field,
    };
  }

  if (issue?.code === "too_big") {
    return {
      title: "This entry is longer than allowed",
      action: sanitizeCopy(msg) || "Shorten this entry slightly and try again.",
      field,
    };
  }

  return {
    title: "Please review this entry",
    action: "Check the highlighted field and try submitting again.",
    field,
  };
}

/**
 * Maps internal, validation, HTTP, or database errors into polite, neutral,
 * actionable Shneiderman-compliant copy with zero ALL-CAPS or numeric codes.
 */
export function mapUserError(error: unknown): UserErrorMessage {
  if (error instanceof ZodError) {
    return mapZodError(error);
  }

  const errObj: ErrorLike =
    typeof error === "object" && error !== null ? (error as ErrorLike) : {};

  const preset = (errObj as { userMessage?: unknown }).userMessage;
  if (
    typeof preset === "object" &&
    preset !== null &&
    typeof (preset as UserErrorMessage).title === "string" &&
    typeof (preset as UserErrorMessage).action === "string"
  ) {
    return { ...(preset as UserErrorMessage) };
  }

  const status = Number(errObj.status ?? errObj.statusCode ?? 0);
  const code = typeof errObj.code === "string" ? errObj.code.toUpperCase() : "";
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof errObj.message === "string"
        ? errObj.message
        : typeof error === "string"
          ? error
          : "";
  const field = typeof errObj.field === "string" ? errObj.field : undefined;

  if (status === 401 || code === "UNAUTHORIZED" || /unauthenticated|sign in required/i.test(rawMessage)) {
    return {
      title: "Your session has ended",
      action: "Sign in with your IUB Google account to continue.",
      field,
    };
  }

  if (
    status === 403 ||
    code === "FORBIDDEN" ||
    code === "SELF_APPROVAL_BLOCKED" ||
    /forbidden|permission|not allowed|self.?approval/i.test(rawMessage)
  ) {
    return {
      title: "This action is restricted",
      action:
        "Your current role does not have permission for this step. Contact the supervising faculty member or the CSE office if you need access.",
      field,
    };
  }

  if (status === 404 || code === "NOT_FOUND" || /not found/i.test(rawMessage)) {
    return {
      title: "We could not find that item",
      action: "It may have been closed or removed. Return to the previous page and refresh.",
      field,
    };
  }

  if (
    status === 413 ||
    code === "PAYLOAD_TOO_LARGE" ||
    /payload too large|too large|exceeds 10/i.test(rawMessage)
  ) {
    return {
      title: "This file is too large",
      action: "Choose a smaller file up to 10 MB, or attach an external link instead.",
      field,
    };
  }

  if (status === 429 || code === "RATE_LIMITED" || /too many requests|rate limit|quota/i.test(rawMessage)) {
    return {
      title: "Service is busy right now",
      action: "Wait a moment and try again, or continue filling out the form manually.",
      field,
    };
  }

  if (
    status === 409 ||
    code === "23505" ||
    /23505|duplicate|already exists|conflict|capacity|filled/i.test(rawMessage)
  ) {
    return {
      title: "This record is already in place",
      action: "Refresh the page to see the latest status before making another change.",
      field,
    };
  }

  if (status === 422 || /exceptional|rationale|criteria|pdf/i.test(rawMessage)) {
    return {
      title: "One more step is required",
      action:
        "Review the required details on this form and complete any missing notes before confirming.",
      field,
    };
  }

  return {
    title: "Unable to complete that request",
    action: "Check your connection and entries, then try again in a moment.",
    field,
  };
}
