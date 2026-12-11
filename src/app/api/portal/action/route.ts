import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  AuthGuardError,
  requireSession,
  type SessionContext,
} from "@/lib/auth/guards";
import { getRepository, type ResearchBridgeRepository } from "@/lib/data";
import { loadDemoDbSnapshot, loadPilotSnapshot } from "@/lib/data/pilot-snapshot";
import type {
  AcceptApplicationOptions,
  AddChannelLinkInput,
  AddOngoingStudentInput,
  CreatePostingInput,
  FacultyAvailabilityPatch,
  FacultyProfilePatch,
  ScheduleProposalInput,
  SendChannelMessageInput,
  StudentOnboardingPatch,
  SubmitApplicationInput,
  SubmitProposalInput,
  UpdatePostingInput,
} from "@/lib/data/repository";
import type { UserRole } from "@/lib/types/domain";

const ActionRequestSchema = z.object({
  method: z.string().min(1),
  args: z.array(z.unknown()).default([]),
});

function forbidden(message: string): never {
  throw new AuthGuardError("FORBIDDEN", message, 403);
}

function assertRole(session: SessionContext, allowedRoles: UserRole[]) {
  if (!allowedRoles.includes(session.user.role)) {
    forbidden("Your current role does not have permission to perform this action.");
  }
}

function assertCapability(
  session: SessionContext,
  flag: "canProxyPost" | "canReviewDeptApps"
) {
  const allowed = session.user.role === "staff" || Boolean(session.user[flag]);
  if (!allowed) {
    forbidden("Your account lacks the department capability required for this action.");
  }
}

async function assertChannelMember(
  repo: ResearchBridgeRepository,
  channelId: string,
  userId: string
) {
  const channel = await repo.getChannel(channelId, userId);
  if (!channel) {
    forbidden("You are not a member of this research channel.");
  }
}

async function executeRepoAction(
  session: SessionContext,
  method: string,
  args: unknown[],
  repo: ResearchBridgeRepository
): Promise<{
  result: unknown;
  activeUserId: string;
  activeRole: UserRole;
  isDemo: boolean;
  demoSessionId: string | null;
}> {
  const userId = session.user.id;
  const isDemo = session.isDemo;
  const demoSessionId = session.demoSessionId;

  switch (method) {
    case "updateStudentOnboarding": {
      assertRole(session, ["student"]);
      const patch = args[1] as StudentOnboardingPatch;
      const result = await repo.updateStudentOnboarding(userId, patch);
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "updateFacultyAvailability": {
      assertRole(session, ["faculty"]);
      const patch = args[1] as FacultyAvailabilityPatch;
      const result = await repo.updateFacultyAvailability(userId, patch);
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "updateFacultyProfile": {
      assertRole(session, ["faculty"]);
      const patch = args[1] as FacultyProfilePatch;
      const result = await repo.updateFacultyProfile(userId, patch);
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "createPosting": {
      const input = args[0] as CreatePostingInput;
      if (session.user.role === "staff") {
        assertCapability(session, "canProxyPost");
        const result = await repo.createPosting({
          ...input,
          actorId: userId,
          postedByStaffId: userId,
        });
        return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
      }
      assertRole(session, ["faculty"]);
      const result = await repo.createPosting({
        ...input,
        actorId: userId,
        facultyId: userId,
        postedByStaffId: undefined,
      });
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "updatePosting": {
      const postingId = String(args[0] ?? "");
      const patch = args[1] as UpdatePostingInput;
      const existing = await repo.getPostingById(postingId);
      if (!existing) {
        return { result: null, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
      }
      if (session.user.role === "staff") {
        assertCapability(session, "canProxyPost");
      } else {
        assertRole(session, ["faculty"]);
        if (existing.facultyId !== userId) {
          forbidden("You can only edit your own research postings.");
        }
      }
      const result = await repo.updatePosting(postingId, {
        ...patch,
        actorId: userId,
      });
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "closePosting": {
      const postingId = String(args[0] ?? "");
      const existing = await repo.getPostingById(postingId);
      if (!existing) {
        return { result: null, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
      }
      if (session.user.role === "staff") {
        assertCapability(session, "canProxyPost");
      } else {
        assertRole(session, ["faculty"]);
        if (existing.facultyId !== userId) {
          forbidden("You can only close your own research postings.");
        }
      }
      const result = await repo.closePosting(postingId, userId);
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "toggleSavedPosting": {
      assertRole(session, ["student"]);
      const postingId = String(args[1] ?? "");
      const result = await repo.toggleSavedPosting(userId, postingId);
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "submitApplication": {
      assertRole(session, ["student"]);
      const input = args[0] as SubmitApplicationInput;
      const result = await repo.submitApplication({
        ...input,
        studentId: userId,
      });
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "withdrawApplication": {
      assertRole(session, ["student"]);
      const applicationId = String(args[0] ?? "");
      const apps = await repo.listApplications({ studentId: userId });
      if (!apps.some((a) => a.id === applicationId)) {
        forbidden("You can only withdraw your own applications.");
      }
      const result = await repo.withdrawApplication(applicationId, userId);
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "markFacultyNotifiedByStaff": {
      assertCapability(session, "canReviewDeptApps");
      const applicationId = String(args[0] ?? "");
      const result = await repo.markFacultyNotifiedByStaff(applicationId, userId);
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "markApplicationViewed":
    case "shortlistApplication":
    case "declineApplication":
    case "acceptApplication": {
      assertRole(session, ["faculty"]);
      const applicationId = String(args[0] ?? "");
      const apps = await repo.listApplications({ facultyId: userId });
      if (!apps.some((a) => a.id === applicationId)) {
        forbidden("You can only review applications to your own postings.");
      }
      let result: unknown;
      if (method === "markApplicationViewed") {
        result = await repo.markApplicationViewed(applicationId, userId);
      } else if (method === "shortlistApplication") {
        result = await repo.shortlistApplication(applicationId, userId);
      } else if (method === "declineApplication") {
        const reason = typeof args[2] === "string" ? args[2] : undefined;
        result = await repo.declineApplication(applicationId, userId, reason);
      } else {
        const options = args[2] as AcceptApplicationOptions;
        result = await repo.acceptApplication(applicationId, userId, options);
      }
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "submitIdeaProposal": {
      assertRole(session, ["student"]);
      const input = args[0] as SubmitProposalInput;
      const result = await repo.submitIdeaProposal({
        ...input,
        studentId: userId,
      });
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "confirmProposalAppointment": {
      assertRole(session, ["student"]);
      const proposalId = String(args[0] ?? "");
      const props = await repo.listProposals({ studentId: userId });
      if (!props.some((p) => p.id === proposalId)) {
        forbidden("You can only confirm appointments on your own proposals.");
      }
      const result = await repo.confirmProposalAppointment(proposalId);
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "requestProposalReschedule": {
      assertRole(session, ["student"]);
      const proposalId = String(args[0] ?? "");
      const note = String(args[2] ?? "");
      const props = await repo.listProposals({ studentId: userId });
      if (!props.some((p) => p.id === proposalId)) {
        forbidden("You can only reschedule appointments on your own proposals.");
      }
      const result = await repo.requestProposalReschedule(proposalId, userId, note);
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "cloneDeclinedProposal": {
      assertRole(session, ["student"]);
      const proposalId = String(args[0] ?? "");
      const props = await repo.listProposals({ studentId: userId });
      if (!props.some((p) => p.id === proposalId)) {
        forbidden("You can only clone your own declined proposals.");
      }
      const result = await repo.cloneDeclinedProposal(proposalId, userId);
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "scheduleProposalMeeting":
    case "acceptProposal":
    case "declineProposal": {
      assertRole(session, ["faculty"]);
      const proposalId = String(args[0] ?? "");
      const props = await repo.listProposals({ facultyId: userId });
      if (!props.some((p) => p.id === proposalId)) {
        forbidden("You can only act on proposals addressed to you.");
      }
      let result: unknown;
      if (method === "scheduleProposalMeeting") {
        const input = args[2] as ScheduleProposalInput;
        result = await repo.scheduleProposalMeeting(proposalId, userId, input);
      } else if (method === "acceptProposal") {
        result = await repo.acceptProposal(proposalId, userId);
      } else {
        const reason = typeof args[2] === "string" ? args[2] : undefined;
        result = await repo.declineProposal(proposalId, userId, reason);
      }
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "sendChannelMessage": {
      const input = args[0] as SendChannelMessageInput;
      await assertChannelMember(repo, input.channelId, userId);
      const result = await repo.sendChannelMessage({
        ...input,
        senderId: userId,
      });
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "addChannelLink": {
      const input = args[0] as AddChannelLinkInput;
      await assertChannelMember(repo, input.channelId, userId);
      const result = await repo.addChannelLink({
        ...input,
        actorId: userId,
      });
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "removeChannelLink": {
      const channelId = String(args[0] ?? "");
      const linkId = String(args[1] ?? "");
      await assertChannelMember(repo, channelId, userId);
      await repo.removeChannelLink(channelId, linkId, userId);
      return { result: null, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "saveChannelScratchpad": {
      const channelId = String(args[0] ?? "");
      const scratchpad = String(args[2] ?? "");
      await assertChannelMember(repo, channelId, userId);
      const result = await repo.saveChannelScratchpad(channelId, userId, scratchpad);
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "markChannelRead": {
      const channelId = String(args[0] ?? "");
      await assertChannelMember(repo, channelId, userId);
      await repo.markChannelRead(channelId, userId);
      return { result: null, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "addOngoingStudent": {
      assertRole(session, ["faculty"]);
      const input = args[0] as AddOngoingStudentInput;
      const result = await repo.addOngoingStudent({
        ...input,
        actorId: userId,
      });
      return { result, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "markNotificationRead": {
      const notificationId = String(args[0] ?? "");
      const mine = await repo.listNotifications(userId);
      if (mine.some((n) => n.id === notificationId)) {
        await repo.markNotificationRead(notificationId);
      }
      return { result: null, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "markAllNotificationsRead": {
      await repo.markAllNotificationsRead(userId);
      return { result: null, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "switchDemoRole": {
      if (!isDemo || !demoSessionId) {
        forbidden("Demo role switching is only available inside an isolated Demo session.");
      }
      const role = args[0] as UserRole;
      const result = await repo.switchDemoRole(role);
      return { result, activeUserId: result.id, activeRole: role, isDemo, demoSessionId };
    }

    case "resetDemoData": {
      if (!isDemo || !demoSessionId) {
        forbidden("Demo data reset is only available inside an isolated Demo session.");
      }
      await repo.resetDemoData();
      return { result: null, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    case "markDemoEmailRead": {
      if (!isDemo || !demoSessionId) {
        forbidden("Demo Mail Inspector is only available inside an isolated Demo session.");
      }
      const emailId = String(args[0] ?? "");
      await repo.markDemoEmailRead(emailId);
      return { result: null, activeUserId: userId, activeRole: session.user.role, isDemo, demoSessionId };
    }

    default:
      throw new AuthGuardError("FORBIDDEN", `Unsupported action "${method}".`, 400);
  }
}

const LIGHTWEIGHT_ACTION_METHODS = new Set([
  "updateFacultyAvailability",
  "updateFacultyProfile",
  "toggleSavedPosting",
  "markNotificationRead",
  "markAllNotificationsRead",
  "shortlistApplication",
  "declineApplication",
  "markApplicationViewed",
  "withdrawApplication",
  "markDemoEmailRead",
  "saveChannelScratchpad",
  "markChannelRead",
  "updateStudentOnboarding",
  "submitIdeaProposal",
]);

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = ActionRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid portal action request." }, { status: 400 });
  }

  try {
    const session = await requireSession();
    const repo = await getRepository(
      session.demoSessionId ?? undefined,
      session.user.id
    );
    const { result, activeRole, isDemo, demoSessionId } = await executeRepoAction(
      session,
      parsed.data.method,
      parsed.data.args,
      repo
    );

    if (LIGHTWEIGHT_ACTION_METHODS.has(parsed.data.method)) {
      return NextResponse.json({ result });
    }

    const snapshot =
      isDemo && demoSessionId
        ? await loadDemoDbSnapshot(demoSessionId, activeRole)
        : await loadPilotSnapshot(session.user, undefined, { skipRosterCheck: true });

    return NextResponse.json({ result, snapshot });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json(
        { message: err.message, code: err.code },
        { status: err.statusCode }
      );
    }
    const message = err instanceof Error ? err.message : "Could not complete action.";
    return NextResponse.json({ message }, { status: 400 });
  }
}
