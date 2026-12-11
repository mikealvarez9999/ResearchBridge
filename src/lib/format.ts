import type { FundingType, PostingType, ProjectStage } from "@/lib/types/domain";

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
  "posting.published": "Posting published",
  "posting.draft_saved": "Posting draft saved",
  "posting.updated": "Posting updated",
  "posting.closed": "Posting closed",
  "posting.reopened": "Posting reopened",
  "application.submitted": "Application submitted",
  "application.withdrawn": "Application withdrawn",
  "application.accepted": "Application accepted",
  "ongoing_student.added": "Ongoing student added",
  "ongoing_student.invited": "Ongoing student added",
  "staff.faculty_reminded": "Faculty reminder logged",
  "proposal.sent": "Idea proposal sent",
  "proposal.appointment_confirmed": "Meeting slot confirmed",
  "proposal.reschedule_requested": "Meeting reschedule requested",
  "proposal.accepted": "Idea proposal accepted",
  "proposal.declined": "Idea proposal declined",
};

export function formatAuditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? "Activity recorded";
}

const EMAIL_EVENT_LABELS: Record<string, string> = {
  "proposal.sent": "New idea proposal received",
  "proposal.appointment_offered": "Meeting slot offered",
  "proposal.reschedule_requested": "Meeting reschedule requested",
  "proposal.accepted": "Idea proposal accepted",
  "proposal.declined": "Idea proposal update",
  "proxy_posting.created": "Proxy posting copy",
  "application.submitted": "New application received",
  "application.accepted": "Application accepted",
  "ongoing_student.added": "Ongoing research channel opened",
  "ongoing_student.invited": "Ongoing research invite",
  "staff.faculty_reminded": "Faculty follow-up reminder",
};

export function formatEmailEventLabel(eventKey: string): string {
  return EMAIL_EVENT_LABELS[eventKey] ?? "Platform notification";
}

const POSTING_TYPE_LABELS: Record<PostingType, string> = {
  thesis: "Thesis",
  senior_project: "Senior Project",
  research_assistant: "Research Assistant",
  volunteer: "Volunteer Research",
};

export function formatPostingTypeLabel(type: PostingType): string {
  return POSTING_TYPE_LABELS[type];
}

const PROJECT_STAGE_LABELS: Record<ProjectStage, string> = {
  just_starting: "Just starting",
  literature_review: "Literature review",
  data_collection: "Data collection",
  implementation: "Implementation",
  writing: "Writing & defense",
};

export function formatProjectStageLabel(stage: ProjectStage): string {
  return PROJECT_STAGE_LABELS[stage];
}

const FUNDING_TYPE_LABELS: Record<FundingType, string> = {
  unpaid_credit: "Course credit / unpaid",
  paid: "Paid stipend",
  volunteer: "Volunteer",
};

export function formatFundingTypeLabel(funding: FundingType): string {
  return FUNDING_TYPE_LABELS[funding];
}

export function formatFileSize(sizeBytes: number): string {
  if (sizeBytes < 1024) return `${sizeBytes} B`;
  const kb = sizeBytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}
