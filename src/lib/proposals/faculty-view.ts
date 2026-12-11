import type { CanonicalStatus } from "@/components/ui/StatusBadge";
import type { DemoSessionSnapshot, IdeaProposal } from "@/lib/types/domain";

export type ProposalTab =
  | "pending"
  | "offered"
  | "meeting"
  | "accepted"
  | "declined"
  | "all";

/**
 * Strictly scopes proposals to those addressed to `facultyId`, newest updated first.
 */
export function buildFacultyProposalRows(
  snapshot: DemoSessionSnapshot,
  facultyId: string
): IdeaProposal[] {
  return snapshot.proposals
    .filter((p) => p.facultyId === facultyId)
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function matchesProposalTab(
  status: IdeaProposal["status"],
  tab: ProposalTab
): boolean {
  switch (tab) {
    case "all":
      return true;
    case "pending":
      return (
        status === "sent" ||
        status === "viewed" ||
        status === "reschedule_requested"
      );
    case "offered":
      return status === "appointment_offered";
    case "meeting":
      return status === "appointment_confirmed" || status === "meeting_held";
    case "accepted":
      return status === "accepted";
    case "declined":
      return status === "declined";
  }
}

export function mapProposalStatusToBadge(
  status: IdeaProposal["status"]
): CanonicalStatus {
  return status === "appointment_confirmed" ? "confirmed" : status;
}

const IUB_WEEKDAYS: Array<{ code: string; full: string; pattern: RegExp }> = [
  { code: "Sun", full: "Sunday", pattern: /\bsun(day)?\b/i },
  { code: "Mon", full: "Monday", pattern: /\bmon(day)?\b/i },
  { code: "Tue", full: "Tuesday", pattern: /\btue(sday)?\b/i },
  { code: "Wed", full: "Wednesday", pattern: /\bwed(nesday)?\b/i },
  { code: "Thu", full: "Thursday", pattern: /\bthu(rsday)?\b/i },
];

export interface FreeDayHighlight {
  code: string;
  full: string;
  isFree: boolean;
}

/**
 * Extracts highlighted IUB teaching days (Sun-Thu) from the student's
 * availability summary so faculty can pick a matching meeting slot on F7.
 */
export function extractFreeDaysFromAvailability(
  availabilitySummary: string
): FreeDayHighlight[] {
  return IUB_WEEKDAYS.map((day) => ({
    code: day.code,
    full: day.full,
    isFree: day.pattern.test(availabilitySummary),
  }));
}
