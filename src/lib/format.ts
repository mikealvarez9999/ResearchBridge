/**
 * Human-friendly academic date and domain label formatters (Nielsen H-2).
 * Prevents raw ISO strings and snake_case enum keys from leaking into the UI.
 */

const SHORT_DATE_FMT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const FULL_DATE_FMT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const TIMESTAMP_FMT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function formatShortDate(isoDate: string): string {
  try {
    const normalized = isoDate.length === 10 ? `${isoDate}T00:00:00Z` : isoDate;
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return isoDate;
    return SHORT_DATE_FMT.format(date);
  } catch {
    return isoDate;
  }
}

export function formatFullDate(isoDate: string): string {
  try {
    const normalized = isoDate.length === 10 ? `${isoDate}T00:00:00Z` : isoDate;
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return isoDate;
    return FULL_DATE_FMT.format(date);
  } catch {
    return isoDate;
  }
}

export function formatTime24To12(time24: string): string {
  const [rawHour, rawMinute] = time24.split(":");
  const hour = Number(rawHour);
  const minute = Number(rawMinute ?? "0");
  if (Number.isNaN(hour) || Number.isNaN(minute)) return time24;
  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${String(minute).padStart(2, "0")} ${period}`;
}

export function formatTimestamp(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return TIMESTAMP_FMT.format(date);
  } catch {
    return iso;
  }
}

const AUDIT_ACTION_LABELS: Record<string, string> = {
  "proxy_posting.created": "Proxy posting published",
  "application.accepted": "Application accepted",
  "ongoing_student.invited": "Ongoing student added",
  "staff.faculty_reminded": "Faculty reminder logged",
  "proposal.appointment_confirmed": "Meeting slot confirmed",
};

export function formatAuditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? "Activity recorded";
}

const EMAIL_EVENT_LABELS: Record<string, string> = {
  "proposal.appointment_offered": "Meeting slot offered",
  "proxy_posting.created": "Proxy posting copy",
  "application.accepted": "Application accepted",
  "staff.faculty_reminded": "Faculty follow-up reminder",
};

export function formatEmailEventLabel(eventKey: string): string {
  return EMAIL_EVENT_LABELS[eventKey] ?? "Platform notification";
}
