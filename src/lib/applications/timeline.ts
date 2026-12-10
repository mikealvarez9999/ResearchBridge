import type { StatusTimelineStep } from "@/components/patterns/StatusTimeline";
import { formatTimestamp } from "@/lib/format";
import type { Application } from "@/lib/types/domain";

/**
 * Builds deterministic, accessible timeline steps for an Application record.
 */
export function buildApplicationTimelineSteps(
  application: Application
): StatusTimelineStep[] {
  const isPending =
    application.status === "submitted" ||
    application.status === "under_review" ||
    application.status === "shortlisted";

  const submittedStep: StatusTimelineStep = {
    id: "submitted",
    label: "Application submitted",
    timestamp: formatTimestamp(application.createdAt),
    detail:
      application.enrolmentType === "exceptional"
        ? "Submitted for faculty Exceptional Enrolment consideration."
        : "Submitted with standard eligibility criteria.",
    state: "completed",
  };

  let reviewStep: StatusTimelineStep;
  if (application.status === "submitted") {
    reviewStep = {
      id: "review",
      label: "Faculty review",
      detail: `Waiting for ${application.facultyName} to review your application.`,
      state: "current",
    };
  } else if (
    application.status === "under_review" ||
    application.status === "shortlisted"
  ) {
    reviewStep = {
      id: "review",
      label:
        application.status === "shortlisted"
          ? "Shortlisted by faculty"
          : "Faculty review in progress",
      timestamp: application.firstViewedByFacultyAt
        ? formatTimestamp(application.firstViewedByFacultyAt)
        : undefined,
      detail:
        application.status === "shortlisted"
          ? `${application.facultyName} shortlisted your application for final selection.`
          : `${application.facultyName} is reviewing your profile and responses.`,
      state: "current",
    };
  } else if (application.status === "withdrawn") {
    reviewStep = {
      id: "review",
      label: "Faculty review",
      timestamp: application.firstViewedByFacultyAt
        ? formatTimestamp(application.firstViewedByFacultyAt)
        : undefined,
      detail: "Review ended when the application was withdrawn.",
      state: "withdrawn",
    };
  } else {
    reviewStep = {
      id: "review",
      label: "Faculty review",
      timestamp: application.firstViewedByFacultyAt
        ? formatTimestamp(application.firstViewedByFacultyAt)
        : undefined,
      detail: `Reviewed by ${application.facultyName}.`,
      state: "completed",
    };
  }

  let decisionStep: StatusTimelineStep;
  if (application.status === "accepted") {
    decisionStep = {
      id: "decision",
      label: "Accepted into project",
      timestamp: application.decidedAt
        ? formatTimestamp(application.decidedAt)
        : undefined,
      detail:
        application.facultyMessage ??
        "Your research communication channel is now open.",
      state: "completed",
    };
  } else if (application.status === "declined") {
    decisionStep = {
      id: "decision",
      label: "Application declined",
      timestamp: application.decidedAt
        ? formatTimestamp(application.decidedAt)
        : undefined,
      detail:
        application.facultyMessage ??
        "The faculty supervisor chose not to proceed with this application.",
      state: "declined",
    };
  } else if (application.status === "withdrawn") {
    decisionStep = {
      id: "decision",
      label: "Withdrawn by student",
      timestamp: application.decidedAt
        ? formatTimestamp(application.decidedAt)
        : undefined,
      detail:
        "You withdrew this application. You may re-apply if the posting is still open.",
      state: "withdrawn",
    };
  } else {
    decisionStep = {
      id: "decision",
      label: "Final decision",
      detail: isPending
        ? "You will receive an in-app notification and email once a decision is recorded."
        : undefined,
      state: "upcoming",
    };
  }

  return [submittedStep, reviewStep, decisionStep];
}
