import { assertNoSelfApproval } from "@/lib/auth/guards";
import { evaluateApplicationEligibility } from "@/lib/applications/eligibility";
import type {
  AcceptApplicationOptions,
  ScheduleProposalInput,
} from "@/lib/data/repository";
import {
  forbidden,
  notFound,
  pushAudit,
  pushDemoMail,
  pushNotification,
  ReviewRuleError,
} from "@/lib/data/review-helpers";
import { validateSafeHttpsUrl } from "@/lib/validators/url";
import type {
  Application,
  DemoSessionSnapshot,
  IdeaProposal,
  ProjectOrigin,
  ResearchChannel,
  UserProfile,
} from "@/lib/types/domain";

const OPEN_APP_STATUSES = new Set<Application["status"]>([
  "submitted",
  "under_review",
  "shortlisted",
]);
const SCHEDULABLE = new Set<IdeaProposal["status"]>([
  "sent",
  "viewed",
  "appointment_offered",
  "reschedule_requested",
]);
const ACCEPTABLE_PROPOSAL = new Set<IdeaProposal["status"]>([
  "appointment_confirmed",
  "meeting_held",
]);
const CLOSED_PROPOSAL = new Set<IdeaProposal["status"]>(["accepted", "declined"]);
const CHANNEL_SEMESTER = "Spring 2027";

function requireFaculty(draft: DemoSessionSnapshot, actorId: string): UserProfile {
  const actor = draft.users.find((u) => u.id === actorId);
  if (!actor) throw notFound();
  if (actor.role !== "faculty") throw forbidden();
  return actor;
}

function findApplication(
  draft: DemoSessionSnapshot,
  applicationId: string,
  actorId: string
): { app: Application; actor: UserProfile } {
  const app = draft.applications.find((a) => a.id === applicationId);
  if (!app) throw notFound();
  assertNoSelfApproval(actorId, {
    studentIds: [app.studentId],
    supervisorIds: [],
  });
  const actor = requireFaculty(draft, actorId);
  if (app.facultyId !== actor.id) throw forbidden();
  return { app, actor };
}

function requireOpenApplication(app: Application): void {
  if (!OPEN_APP_STATUSES.has(app.status)) {
    throw new ReviewRuleError({
      title: "This application was already decided",
      action: "Refresh the page to see its latest status before making another change.",
    });
  }
}

export function markApplicationViewedDraft(
  draft: DemoSessionSnapshot,
  applicationId: string,
  actorId: string,
  nowIso: string
): Application {
  const { app } = findApplication(draft, applicationId, actorId);
  if (!app.firstViewedByFacultyAt) {
    app.firstViewedByFacultyAt = nowIso;
    if (app.status === "submitted") {
      app.status = "under_review";
    }
  }
  return { ...app };
}

export function shortlistApplicationDraft(
  draft: DemoSessionSnapshot,
  applicationId: string,
  actorId: string,
  nowIso: string
): Application {
  const { app, actor } = findApplication(draft, applicationId, actorId);
  requireOpenApplication(app);
  app.status = "shortlisted";
  app.firstViewedByFacultyAt ??= nowIso;

  pushAudit(draft, actor, {
    action: "application.shortlisted",
    summary: `${actor.name} shortlisted ${app.studentName} for ${app.postingTitle}.`,
    targetType: "application",
    targetId: app.id,
  }, nowIso);
  pushNotification(
    draft,
    app.studentId,
    "applications",
    `You were shortlisted for ${app.postingTitle}`,
    `${actor.name} shortlisted your application. Expect a follow-up soon.`,
    "/student/applications",
    nowIso
  );
  return { ...app };
}

export function declineApplicationDraft(
  draft: DemoSessionSnapshot,
  applicationId: string,
  actorId: string,
  reason: string | undefined,
  nowIso: string
): Application {
  const { app, actor } = findApplication(draft, applicationId, actorId);
  requireOpenApplication(app);
  const note = reason?.trim();
  app.status = "declined";
  app.decidedAt = nowIso;
  if (note) app.facultyMessage = note;

  pushAudit(draft, actor, {
    action: "application.declined",
    summary: `${actor.name} declined ${app.studentName} for ${app.postingTitle}.`,
    targetType: "application",
    targetId: app.id,
  }, nowIso);
  pushNotification(
    draft,
    app.studentId,
    "applications",
    `Update on ${app.postingTitle}`,
    note
      ? `${actor.name} could not offer a place this time: ${note}`
      : `${actor.name} could not offer a place this time. Other postings may be a good fit.`,
    "/student/applications",
    nowIso
  );
  return { ...app };
}

function buildChannel(
  base: Pick<
    ResearchChannel,
    | "id"
    | "title"
    | "type"
    | "stage"
    | "origin"
    | "exceptionalReason"
    | "facultyId"
    | "facultyName"
    | "studentId"
    | "studentName"
    | "studentIubId"
  >,
  welcome: string,
  nowIso: string
): ResearchChannel {
  return {
    ...base,
    semester: CHANNEL_SEMESTER,
    status: "active",
    studentAccountStatus: "active",
    pinnedDecisions: [],
    links: [],
    messages: [
      {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        channelId: base.id,
        senderId: base.facultyId,
        senderName: base.facultyName,
        senderRole: "faculty",
        body: welcome,
        createdAt: nowIso,
      },
    ],
    unreadCount: 1,
    updatedAt: nowIso,
  };
}

export function acceptApplicationDraft(
  draft: DemoSessionSnapshot,
  applicationId: string,
  actorId: string,
  options: AcceptApplicationOptions,
  nowIso: string
): Application {
  const { app, actor } = findApplication(draft, applicationId, actorId);
  requireOpenApplication(app);

  const posting = draft.postings.find((p) => p.id === app.postingId);
  const profile = draft.studentProfiles[app.studentId];
  const student = draft.users.find((u) => u.id === app.studentId);
  if (!posting || !profile || !student) throw notFound();

  const eligibility = evaluateApplicationEligibility(
    app,
    posting,
    profile,
    draft.skills
  );
  const isExceptional = eligibility.tier !== "eligible";
  const reason = options.exceptionalReason?.trim() ?? "";

  if (isExceptional && options.enrolmentType === "standard") {
    throw new ReviewRuleError({
      title: "Use Exceptional Enrolment for this applicant",
      action:
        "This applicant does not meet every posted criterion. Choose Exceptional Enrolment and record your rationale to accept.",
    });
  }
  if (options.enrolmentType === "exceptional" && !reason) {
    throw new ReviewRuleError({
      title: "A short rationale is needed",
      action:
        "Explain why this applicant is a good fit so the exceptional enrolment rationale is on record.",
    });
  }
  if (posting.filledCount >= posting.openings && !options.allowOverCapacity) {
    throw new ReviewRuleError({
      title: "All openings are already filled",
      action: `${posting.title} has ${posting.filledCount} of ${posting.openings} openings filled. Confirm the over-capacity override to accept anyway.`,
    });
  }

  const enrolmentType = isExceptional ? "exceptional" : options.enrolmentType;
  const origin: ProjectOrigin =
    enrolmentType === "exceptional" ? "exceptional_enrolment" : "accepted_application";
  const channelId = `chan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  draft.channels.unshift(
    buildChannel(
      {
        id: channelId,
        title: posting.title,
        type: posting.type,
        stage: posting.stage,
        origin,
        exceptionalReason: enrolmentType === "exceptional" ? reason : undefined,
        facultyId: actor.id,
        facultyName: actor.name,
        studentId: student.id,
        studentName: student.name,
        studentIubId: profile.iubId,
      },
      `Welcome aboard, ${student.name.split(" ")[0]}. Use this channel for decisions, links, and meeting plans.`,
      nowIso
    )
  );

  app.status = "accepted";
  app.enrolmentType = enrolmentType;
  app.exceptionalReason = enrolmentType === "exceptional" ? reason : undefined;
  app.channelId = channelId;
  app.decidedAt = nowIso;
  app.eligibilityTier = eligibility.tier;
  app.eligibilityScore = eligibility.score;

  posting.filledCount += 1;
  if (posting.filledCount >= posting.openings) posting.status = "filled";
  posting.updatedAt = nowIso;

  pushAudit(draft, actor, {
    action:
      enrolmentType === "exceptional"
        ? "application.accepted_exceptional"
        : "application.accepted",
    summary:
      enrolmentType === "exceptional"
        ? `${actor.name} accepted ${app.studentName} via Exceptional Enrolment for ${posting.title}: ${reason}`
        : `${actor.name} accepted ${app.studentName} for ${posting.title}.`,
    targetType: "application",
    targetId: app.id,
  }, nowIso);
  pushNotification(
    draft,
    student.id,
    "applications",
    `Accepted: ${posting.title}`,
    `${actor.name} accepted your application. Your research channel is ready.`,
    "/student#active-channel",
    nowIso
  );
  pushDemoMail(
    draft,
    student,
    `Accepted: ${posting.title}`,
    [
      `${actor.name} accepted your application for ${posting.title}.`,
      "Open ResearchBridge to join your new research channel.",
    ],
    "/student#active-channel",
    "application.accepted",
    nowIso
  );
  return { ...app };
}

function validateSlot(input: ScheduleProposalInput): string {
  const location = input.locationOrUrl.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(Date.parse(input.date))) {
    throw new ReviewRuleError({
      title: "Choose a meeting date",
      action: "Pick the day you would like to meet.",
    });
  }
  if (!/^\d{2}:\d{2}$/.test(input.time)) {
    throw new ReviewRuleError({
      title: "Choose a meeting time",
      action: "Enter the start time for the meeting.",
    });
  }
  if (!(input.durationMinutes >= 10 && input.durationMinutes <= 180)) {
    throw new ReviewRuleError({
      title: "Check the meeting length",
      action: "Choose a duration between 10 and 180 minutes.",
    });
  }
  if (input.meetingType === "online") {
    const checked = validateSafeHttpsUrl(location);
    if (!checked.ok) {
      throw new ReviewRuleError({
        title: "Check the meeting link",
        action: checked.message,
      });
    }
    return checked.url;
  }
  if (!location) {
    throw new ReviewRuleError({
      title: "Add a room or location",
      action: "Tell the student where to meet, for example BC 5014.",
    });
  }
  return location;
}

function findProposal(
  draft: DemoSessionSnapshot,
  proposalId: string,
  actorId: string
): { proposal: IdeaProposal; actor: UserProfile } {
  const proposal = draft.proposals.find((p) => p.id === proposalId);
  if (!proposal) throw notFound();
  assertNoSelfApproval(actorId, {
    studentIds: [proposal.studentId],
    supervisorIds: [],
  });
  const actor = requireFaculty(draft, actorId);
  if (proposal.facultyId !== actor.id) throw forbidden();
  return { proposal, actor };
}

export function scheduleProposalMeetingDraft(
  draft: DemoSessionSnapshot,
  proposalId: string,
  actorId: string,
  input: ScheduleProposalInput,
  nowIso: string
): IdeaProposal {
  const { proposal, actor } = findProposal(draft, proposalId, actorId);
  if (!SCHEDULABLE.has(proposal.status)) {
    throw new ReviewRuleError({
      title: "This proposal can no longer be scheduled",
      action: "Refresh the page to see its latest status.",
    });
  }
  const location = validateSlot(input);
  const message = input.message?.trim();

  proposal.appointment = {
    id: `appt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    proposedDate: input.date,
    proposedTime: input.time,
    durationMinutes: input.durationMinutes,
    meetingType: input.meetingType,
    locationOrUrl: location,
    note: message || undefined,
    status: "offered",
  };
  proposal.status = "appointment_offered";
  if (message) proposal.facultyMessage = message;
  proposal.updatedAt = nowIso;

  pushAudit(draft, actor, {
    action: "proposal.meeting_scheduled",
    summary: `${actor.name} offered ${proposal.studentName} a meeting on ${input.date} at ${input.time} for "${proposal.title}".`,
    targetType: "proposal",
    targetId: proposal.id,
  }, nowIso);
  pushNotification(
    draft,
    proposal.studentId,
    "proposals",
    `Meeting offered by ${actor.name}`,
    `${actor.name} proposed ${input.date} at ${input.time} for "${proposal.title}". Confirm or ask for another time.`,
    "/student/proposals",
    nowIso
  );
  const student = draft.users.find((u) => u.id === proposal.studentId);
  if (student) {
    pushDemoMail(
      draft,
      student,
      `Meeting offered: ${proposal.title}`,
      [
        `${actor.name} proposed ${input.date} at ${input.time} (${input.durationMinutes} minutes, ${input.meetingType === "online" ? "online" : "in person"}) for "${proposal.title}".`,
        "Open ResearchBridge to confirm or ask for another time.",
      ],
      "/student/proposals",
      "proposal.meeting_scheduled",
      nowIso
    );
  }
  return cloneProposal(proposal);
}

export function acceptProposalDraft(
  draft: DemoSessionSnapshot,
  proposalId: string,
  actorId: string,
  nowIso: string
): IdeaProposal {
  const { proposal, actor } = findProposal(draft, proposalId, actorId);
  if (!ACCEPTABLE_PROPOSAL.has(proposal.status)) {
    throw new ReviewRuleError({
      title: "Hold the meeting first",
      action:
        "Schedule the meeting and wait for the student to confirm it before accepting this proposal.",
    });
  }
  const profile = draft.studentProfiles[proposal.studentId];
  const channelId = `chan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  draft.channels.unshift(
    buildChannel(
      {
        id: channelId,
        title: proposal.title,
        type: "senior_project",
        stage: "just_starting",
        origin: "accepted_proposal",
        facultyId: actor.id,
        facultyName: actor.name,
        studentId: proposal.studentId,
        studentName: proposal.studentName,
        studentIubId: profile?.iubId ?? proposal.studentIubId,
      },
      `Great meeting. Let us use this channel to plan the first milestones for "${proposal.title}".`,
      nowIso
    )
  );
  proposal.status = "accepted";
  proposal.channelId = channelId;
  if (proposal.appointment) proposal.appointment.status = "completed";
  proposal.updatedAt = nowIso;

  pushAudit(draft, actor, {
    action: "proposal.accepted",
    summary: `${actor.name} accepted "${proposal.title}" from ${proposal.studentName} and opened a channel.`,
    targetType: "proposal",
    targetId: proposal.id,
  }, nowIso);
  pushNotification(
    draft,
    proposal.studentId,
    "proposals",
    `Proposal accepted: ${proposal.title}`,
    `${actor.name} accepted your idea. Your research channel is ready.`,
    "/student#active-channel",
    nowIso
  );
  const student = draft.users.find((u) => u.id === proposal.studentId);
  if (student) {
    pushDemoMail(
      draft,
      student,
      `Proposal accepted: ${proposal.title}`,
      [
        `${actor.name} accepted your proposal "${proposal.title}".`,
        "Open ResearchBridge to join your new research channel.",
      ],
      "/student#active-channel",
      "proposal.accepted",
      nowIso
    );
  }
  return cloneProposal(proposal);
}

export function declineProposalDraft(
  draft: DemoSessionSnapshot,
  proposalId: string,
  actorId: string,
  reason: string | undefined,
  nowIso: string
): IdeaProposal {
  const { proposal, actor } = findProposal(draft, proposalId, actorId);
  if (CLOSED_PROPOSAL.has(proposal.status)) {
    throw new ReviewRuleError({
      title: "This proposal was already decided",
      action: "Refresh the page to see its latest status.",
    });
  }
  const note = reason?.trim();
  proposal.status = "declined";
  proposal.facultyMessage = note || "Unable to supervise this topic this semester.";
  if (proposal.appointment) proposal.appointment.status = "cancelled";
  proposal.updatedAt = nowIso;

  pushAudit(draft, actor, {
    action: "proposal.declined",
    summary: `${actor.name} declined "${proposal.title}" from ${proposal.studentName}.`,
    targetType: "proposal",
    targetId: proposal.id,
  }, nowIso);
  pushNotification(
    draft,
    proposal.studentId,
    "proposals",
    `Update on your proposal`,
    `${actor.name} could not supervise "${proposal.title}": ${proposal.facultyMessage}`,
    "/student/proposals",
    nowIso
  );
  return cloneProposal(proposal);
}

function cloneProposal(p: IdeaProposal): IdeaProposal {
  return {
    ...p,
    teammateIubIds: [...p.teammateIubIds],
    appointment: p.appointment ? { ...p.appointment } : undefined,
  };
}
