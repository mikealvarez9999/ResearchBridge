import type { StatusTimelineStep } from "@/components/patterns/StatusTimeline";
import { formatShortDate, formatTime24To12, formatTimestamp } from "@/lib/format";
import type { IdeaProposal } from "@/lib/types/domain";

/**
 * Builds deterministic, accessible timeline steps for an IdeaProposal record.
 */
export function buildProposalTimelineSteps(
  proposal: IdeaProposal
): StatusTimelineStep[] {
  const sentStep: StatusTimelineStep = {
    id: "sent",
    label: "Proposal sent privately",
    timestamp: formatTimestamp(proposal.createdAt),
    detail: `Sent exclusively to ${proposal.facultyName}.`,
    state: "completed",
  };

  let reviewStep: StatusTimelineStep;
  if (proposal.status === "sent") {
    reviewStep = {
      id: "review",
      label: "Faculty review",
      detail: `Waiting for ${proposal.facultyName} to open and review your pitch.`,
      state: "current",
    };
  } else if (proposal.status === "viewed") {
    reviewStep = {
      id: "review",
      label: "Viewed by faculty",
      timestamp: formatTimestamp(proposal.updatedAt),
      detail: `${proposal.facultyName} has opened your proposal and is considering next steps.`,
      state: "current",
    };
  } else {
    reviewStep = {
      id: "review",
      label: "Reviewed by faculty",
      detail: `${proposal.facultyName} reviewed your proposal.`,
      state: "completed",
    };
  }

  let meetingStep: StatusTimelineStep;
  const appt = proposal.appointment;
  if (proposal.status === "appointment_offered" && appt) {
    meetingStep = {
      id: "meeting",
      label: "Meeting slot offered",
      timestamp: formatTimestamp(proposal.updatedAt),
      detail: `${formatShortDate(appt.proposedDate)} at ${formatTime24To12(appt.proposedTime)} (${appt.locationOrUrl}).`,
      state: "current",
    };
  } else if (proposal.status === "reschedule_requested" && appt) {
    meetingStep = {
      id: "meeting",
      label: "Reschedule requested",
      timestamp: formatTimestamp(proposal.updatedAt),
      detail: appt.note
        ? `Your note: "${appt.note}"`
        : "Waiting for faculty to offer an alternate meeting slot.",
      state: "current",
    };
  } else if (proposal.status === "appointment_confirmed" && appt) {
    meetingStep = {
      id: "meeting",
      label: "Meeting confirmed",
      timestamp: formatTimestamp(proposal.updatedAt),
      detail: `Confirmed for ${formatShortDate(appt.proposedDate)} at ${formatTime24To12(appt.proposedTime)} (${appt.locationOrUrl}).`,
      state: "current",
    };
  } else if (
    proposal.status === "meeting_held" ||
    proposal.status === "accepted" ||
    (proposal.status === "declined" && Boolean(appt))
  ) {
    meetingStep = {
      id: "meeting",
      label: "Supervision meeting",
      detail: appt
        ? `Discussed on ${formatShortDate(appt.proposedDate)} with ${proposal.facultyName}.`
        : "Initial discussion completed.",
      state: "completed",
    };
  } else if (proposal.status === "declined") {
    meetingStep = {
      id: "meeting",
      label: "Supervision meeting",
      detail: "Closed without scheduling a meeting.",
      state: "withdrawn",
    };
  } else {
    meetingStep = {
      id: "meeting",
      label: "Supervision meeting",
      detail: "If your pitch fits, the faculty member may offer a 20-minute meeting.",
      state: "upcoming",
    };
  }

  let decisionStep: StatusTimelineStep;
  if (proposal.status === "accepted") {
    decisionStep = {
      id: "decision",
      label: "Proposal accepted",
      timestamp: formatTimestamp(proposal.updatedAt),
      detail:
        proposal.facultyMessage ??
        "Your research communication channel is now open.",
      state: "completed",
    };
  } else if (proposal.status === "declined") {
    decisionStep = {
      id: "decision",
      label: "Proposal declined",
      timestamp: formatTimestamp(proposal.updatedAt),
      detail:
        proposal.facultyMessage ??
        "You can now clone this proposal and send it to another faculty member.",
      state: "declined",
    };
  } else {
    decisionStep = {
      id: "decision",
      label: "Supervision decision",
      detail: "Faculty decision will appear here after review or meeting.",
      state: "upcoming",
    };
  }

  return [sentStep, reviewStep, meetingStep, decisionStep];
}
