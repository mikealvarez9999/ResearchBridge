import type { AddOngoingStudentInput } from "@/lib/data/repository";
import {
  forbidden,
  notFound,
  pushAudit,
  pushDemoMail,
  pushNotification,
  ReviewRuleError,
} from "@/lib/data/review-helpers";
import { formatPostingTypeLabel } from "@/lib/format";
import type {
  DemoSessionSnapshot,
  ResearchChannel,
  UserProfile,
} from "@/lib/types/domain";

const SEVEN_DIGIT_ID_RE = /^\d{7}$/;
const IUB_EMAIL_RE = /^([^\s@]+)@iub\.edu\.bd$/i;

export interface ParsedStudentIdentifier {
  iubId: string;
  email: string;
}

export function parseStudentIdentifier(raw: string): ParsedStudentIdentifier {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new ReviewRuleError({
      title: "Enter a student IUB ID or email",
      action:
        "Provide a 7-digit IUB ID (for example, 2210345) or an @iub.edu.bd email address.",
      field: "studentIdentifier",
    });
  }

  if (SEVEN_DIGIT_ID_RE.test(trimmed)) {
    return {
      iubId: trimmed,
      email: `${trimmed}@iub.edu.bd`,
    };
  }

  if (trimmed.includes("@")) {
    const match = IUB_EMAIL_RE.exec(trimmed);
    if (!match) {
      throw new ReviewRuleError({
        title: "Use an @iub.edu.bd email address",
        action:
          "Only @iub.edu.bd institutional emails or 7-digit IUB IDs can be linked to ResearchBridge.",
        field: "studentIdentifier",
      });
    }
    const localPart = match[1] ?? "";
    return {
      iubId: SEVEN_DIGIT_ID_RE.test(localPart) ? localPart : localPart.toLowerCase(),
      email: trimmed.toLowerCase(),
    };
  }

  throw new ReviewRuleError({
    title: "Check the student ID or email format",
    action:
      "Enter a 7-digit IUB ID (for example, 2210345) or an @iub.edu.bd institutional email address.",
    field: "studentIdentifier",
  });
}

function cloneChannel(channel: ResearchChannel): ResearchChannel {
  return {
    ...channel,
    pinnedDecisions: [...channel.pinnedDecisions],
    links: channel.links.map((l) => ({ ...l })),
    messages: channel.messages.map((m) => ({ ...m })),
  };
}

export function addOngoingStudentDraft(
  draft: DemoSessionSnapshot,
  input: AddOngoingStudentInput,
  nowIso: string
): ResearchChannel {
  const actor = draft.users.find((u) => u.id === input.actorId);
  if (!actor) throw notFound();
  if (actor.role !== "faculty") throw forbidden();

  const parsed = parseStudentIdentifier(input.studentIdentifier);
  const trimmedTitle = input.projectTitle.trim();
  if (trimmedTitle.length < 3) {
    throw new ReviewRuleError({
      title: "Add a project title",
      action: "Enter a short project title (at least 3 characters) for this channel.",
      field: "projectTitle",
    });
  }

  const trimmedSemester = input.startSemester.trim();
  if (!trimmedSemester) {
    throw new ReviewRuleError({
      title: "Select a start semester",
      action: "Specify when this ongoing research project started (for example, Spring 2027).",
      field: "startSemester",
    });
  }

  let targetUser = draft.users.find(
    (u) =>
      u.email.toLowerCase() === parsed.email ||
      (Boolean(u.iubId) && u.iubId === parsed.iubId)
  );

  if (targetUser && targetUser.role !== "student") {
    throw new ReviewRuleError({
      title: "This account is not a student profile",
      action:
        "Enter a student 7-digit IUB ID or student @iub.edu.bd email address.",
      field: "studentIdentifier",
    });
  }

  const duplicate = draft.channels.some(
    (ch) =>
      ch.facultyId === actor.id &&
      ch.status === "active" &&
      ch.title.trim().toLowerCase() === trimmedTitle.toLowerCase() &&
      ((targetUser && ch.studentId === targetUser.id) ||
        ch.studentIubId === parsed.iubId)
  );

  if (duplicate) {
    throw new ReviewRuleError({
      title: "This student is already on your active roster",
      action: `${targetUser?.name ?? parsed.iubId} already has an active channel for "${trimmedTitle}".`,
      field: "projectTitle",
    });
  }

  const wasInvited = !targetUser;
  if (!targetUser) {
    const providedName = input.studentName?.trim();
    const newUser: UserProfile = {
      id: `user-student-${parsed.iubId}-${Date.now().toString(36)}`,
      email: parsed.email,
      name: providedName && providedName.length > 0 ? providedName : `Student ${parsed.iubId}`,
      role: "student",
      status: "invited",
      department: "CSE",
      iubId: parsed.iubId,
      isDemo: true,
      createdAt: nowIso,
    };
    draft.users.push(newUser);
    targetUser = newUser;
  }

  const channelId = `chan-ongoing-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const trimmedNotes = input.notes?.trim();
  const typeLabel = formatPostingTypeLabel(input.type).toLowerCase();
  const introBody = trimmedNotes
    ? `Added your ongoing ${typeLabel} project (${trimmedSemester}). Notes: ${trimmedNotes}`
    : `Added your ongoing ${typeLabel} project (${trimmedSemester}) to ResearchBridge.`;

  const channel: ResearchChannel = {
    id: channelId,
    title: trimmedTitle,
    type: input.type,
    semester: trimmedSemester,
    origin: "ongoing_research",
    stage: input.stage,
    status: "active",
    facultyId: actor.id,
    facultyName: actor.name,
    studentId: targetUser.id,
    studentName: targetUser.name,
    studentIubId: targetUser.iubId ?? parsed.iubId,
    studentAccountStatus: targetUser.status,
    pinnedDecisions: trimmedNotes ? [trimmedNotes] : [],
    links: [],
    messages: [
      {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        channelId,
        senderId: actor.id,
        senderName: actor.name,
        senderRole: "faculty",
        body: introBody,
        createdAt: nowIso,
      },
    ],
    unreadCount: targetUser.status === "active" ? 1 : 0,
    updatedAt: nowIso,
  };

  draft.channels.unshift(channel);

  const action =
    targetUser.status === "invited"
      ? "ongoing_student.invited"
      : "ongoing_student.added";

  pushAudit(
    draft,
    actor,
    {
      action,
      summary:
        targetUser.status === "invited"
          ? `Added ongoing ${typeLabel} student ${targetUser.name} (${channel.studentIubId}) with pre-login auto-bind channel.`
          : `Added ongoing ${typeLabel} student ${targetUser.name} (${channel.studentIubId}) to active roster.`,
      targetType: "channel",
      targetId: channel.id,
    },
    nowIso
  );

  if (targetUser.status === "active") {
    pushNotification(
      draft,
      targetUser.id,
      "channels",
      `New research channel: ${channel.title}`,
      `${actor.name} added your ongoing ${typeLabel} project to ResearchBridge.`,
      `/channels/${channel.id}`,
      nowIso
    );
  }

  pushDemoMail(
    draft,
    { email: targetUser.email, name: targetUser.name },
    wasInvited
      ? `You were added to ${channel.title} on ResearchBridge`
      : `New research channel opened: ${channel.title}`,
    [
      `${actor.name} added your ongoing ${typeLabel} project "${channel.title}" (${trimmedSemester}) to ResearchBridge.`,
      wasInvited
        ? `Sign in with your IUB Google account (${targetUser.email}) to auto-bind your profile and access your shared channel.`
        : "Open ResearchBridge to view notes, pinned links, and updates.",
    ],
    `/channels/${channel.id}`,
    action,
    nowIso
  );

  return cloneChannel(channel);
}

export function bindInvitedUserOnSignInDraft(
  draft: DemoSessionSnapshot,
  email: string,
  name?: string
): UserProfile {
  const normalized = email.trim().toLowerCase();
  const match = IUB_EMAIL_RE.exec(normalized);
  if (!match) {
    throw new ReviewRuleError({
      title: "Use your @iub.edu.bd account",
      action: "Sign in with an institutional @iub.edu.bd email address.",
      field: "email",
    });
  }

  const user = draft.users.find((u) => u.email.toLowerCase() === normalized);
  if (!user) {
    throw notFound();
  }

  if (user.status === "invited") {
    user.status = "active";
  }
  const cleanName = name?.trim();
  if (cleanName && cleanName.length > 0) {
    user.name = cleanName;
  }

  for (const ch of draft.channels) {
    if (ch.studentId === user.id) {
      ch.studentAccountStatus = user.status;
      ch.studentName = user.name;
    }
  }

  return { ...user };
}
