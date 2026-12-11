"use client";

import type { ResearchBridgeRepository } from "@/lib/data/repository";
import type {
  Application,
  DemoSessionSnapshot,
  FacultyProfile,
  IdeaProposal,
  StudentProfile,
  UserProfile,
  UserRole,
} from "@/lib/types/domain";

export interface PilotClientRepositoryOptions {
  getSnapshot: () => DemoSessionSnapshot;
  onSnapshotUpdate: (next: DemoSessionSnapshot) => void;
  activeUserId: string;
}

function patchSnapshotFromAction(
  snap: DemoSessionSnapshot,
  method: string,
  args: unknown[],
  result: unknown
): DemoSessionSnapshot | null {
  switch (method) {
    case "updateFacultyAvailability":
    case "updateFacultyProfile": {
      const profile = result as FacultyProfile;
      if (!profile?.userId) return null;
      return {
        ...snap,
        facultyProfiles: { ...snap.facultyProfiles, [profile.userId]: profile },
        users: snap.users.map((u) =>
          u.id === profile.userId
            ? {
                ...u,
                name: profile.name,
                title: profile.designation,
                officeRoom: profile.officeRoom,
              }
            : u
        ),
      };
    }
    case "toggleSavedPosting": {
      const studentId = args[0] as string;
      const postingId = args[1] as string;
      const saved = Boolean(result);
      const current = snap.savedPostingIdsByStudent[studentId] ?? [];
      const nextIds = saved
        ? current.includes(postingId)
          ? current
          : [...current, postingId]
        : current.filter((id) => id !== postingId);
      return {
        ...snap,
        savedPostingIdsByStudent: {
          ...snap.savedPostingIdsByStudent,
          [studentId]: nextIds,
        },
      };
    }
    case "markNotificationRead": {
      const notificationId = args[0] as string;
      return {
        ...snap,
        notifications: snap.notifications.map((n) =>
          n.id === notificationId ? { ...n, isRead: true } : n
        ),
      };
    }
    case "markAllNotificationsRead": {
      const userId = args[0] as string;
      return {
        ...snap,
        notifications: snap.notifications.map((n) =>
          n.userId === userId ? { ...n, isRead: true } : n
        ),
      };
    }
    case "shortlistApplication":
    case "declineApplication":
    case "markApplicationViewed":
    case "withdrawApplication": {
      const app = result as Application;
      if (!app?.id) return null;
      return {
        ...snap,
        applications: snap.applications.map((a) => (a.id === app.id ? app : a)),
      };
    }
    case "markDemoEmailRead": {
      const emailId = args[0] as string;
      return {
        ...snap,
        demoEmails: snap.demoEmails.map((e) =>
          e.id === emailId ? { ...e, isRead: true } : e
        ),
      };
    }
    case "saveChannelScratchpad": {
      const channelId = args[0] as string;
      const scratchpad = args[2] as string;
      return {
        ...snap,
        channels: snap.channels.map((c) =>
          c.id === channelId ? { ...c, scratchpad } : c
        ),
      };
    }
    case "markChannelRead": {
      const channelId = args[0] as string;
      const actorId = args[1] as string;
      return {
        ...snap,
        channels: snap.channels.map((c) =>
          c.id === channelId
            ? {
                ...c,
                unreadByUserId: { ...c.unreadByUserId, [actorId]: 0 },
              }
            : c
        ),
      };
    }
    case "updateStudentOnboarding": {
      const userId = args[0] as string;
      const profile = result as StudentProfile;
      return {
        ...snap,
        studentProfiles: { ...snap.studentProfiles, [userId]: profile },
        users: snap.users.map((u) =>
          u.id === userId ? { ...u, status: "active" } : u
        ),
      };
    }
    case "submitIdeaProposal": {
      const proposal = result as IdeaProposal;
      if (!proposal?.id) return null;
      return {
        ...snap,
        proposals: [proposal, ...snap.proposals],
      };
    }
    default:
      return null;
  }
}

/**
 * Client-side ResearchBridgeRepository proxy for Pilot Mode and DB-backed Demo Sandbox.
 * Read methods inspect the hydrated server snapshot; mutations execute on
 * `/api/portal/action` (enforcing Line-1 auth/RBAC) and refresh the snapshot.
 */
export function createPilotClientRepository(
  options: PilotClientRepositoryOptions
): ResearchBridgeRepository {
  async function invoke<T>(method: string, ...args: unknown[]): Promise<T> {
    const res = await fetch("/api/portal/action", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ method, args }),
    });
    const data = (await res.json().catch(() => null)) as {
      result?: T;
      snapshot?: DemoSessionSnapshot;
      message?: string;
      code?: string;
    } | null;

    if (!res.ok) {
      throw Object.assign(
        new Error(data?.message ?? "Could not complete request."),
        { status: res.status, code: data?.code }
      );
    }

    if (data?.snapshot) {
      options.onSnapshotUpdate(data.snapshot);
    } else {
      const patched = patchSnapshotFromAction(
        options.getSnapshot(),
        method,
        args,
        data?.result
      );
      if (patched) {
        options.onSnapshotUpdate(patched);
      }
    }
    return data?.result as T;
  }

  function findActiveUser(): UserProfile {
    const snap = options.getSnapshot();
    const found =
      snap.users.find((u) => u.id === options.activeUserId) ?? snap.users[0];
    if (found) return found;
    return {
      id: options.activeUserId,
      email: "",
      name: "ResearchBridge User",
      role: snap.activeRole,
      status: "active",
      department: "CSE",
      isDemo: false,
      createdAt: new Date().toISOString(),
    };
  }

  return {
    getSessionId: () => options.getSnapshot().sessionId,
    getActiveUser: async () => findActiveUser(),
    switchDemoRole: (role: UserRole) => invoke("switchDemoRole", role),
    resetDemoData: () => invoke("resetDemoData"),
    listSkills: async () => options.getSnapshot().skills,
    listCourses: async () => options.getSnapshot().courses,
    getStudentProfile: async (userId: string) =>
      options.getSnapshot().studentProfiles[userId] ?? null,
    updateStudentOnboarding: (userId, patch) =>
      invoke("updateStudentOnboarding", userId, patch),
    getFacultyProfile: async (userId: string) =>
      options.getSnapshot().facultyProfiles[userId] ?? null,
    listFaculty: async () =>
      Object.values(options.getSnapshot().facultyProfiles),
    updateFacultyAvailability: (facultyId, patch) =>
      invoke("updateFacultyAvailability", facultyId, patch),
    updateFacultyProfile: (facultyId, patch) =>
      invoke("updateFacultyProfile", facultyId, patch),
    getStaffProfile: async (userId: string) =>
      options.getSnapshot().staffProfiles[userId] ?? null,
    listPostings: async (filter) => {
      let list = options.getSnapshot().postings;
      if (filter?.status) {
        list = list.filter((p) => p.status === filter.status);
      }
      if (filter?.facultyId) {
        list = list.filter((p) => p.facultyId === filter.facultyId);
      }
      return list;
    },
    getPostingById: async (postingId) =>
      options.getSnapshot().postings.find((p) => p.id === postingId) ?? null,
    createPosting: (input) => invoke("createPosting", input),
    updatePosting: (postingId, patch) =>
      invoke("updatePosting", postingId, patch),
    closePosting: (postingId, actorId) =>
      invoke("closePosting", postingId, actorId),
    listSavedPostingIds: async (studentId) =>
      options.getSnapshot().savedPostingIdsByStudent[studentId] ?? [],
    toggleSavedPosting: (studentId, postingId) =>
      invoke("toggleSavedPosting", studentId, postingId),
    listApplications: async (filter) => {
      let list = options.getSnapshot().applications;
      if (filter?.studentId) {
        list = list.filter((a) => a.studentId === filter.studentId);
      }
      if (filter?.facultyId) {
        list = list.filter((a) => a.facultyId === filter.facultyId);
      }
      if (filter?.postingId) {
        list = list.filter((a) => a.postingId === filter.postingId);
      }
      return list;
    },
    submitApplication: (input) => invoke("submitApplication", input),
    withdrawApplication: (applicationId, studentId) =>
      invoke("withdrawApplication", applicationId, studentId),
    markFacultyNotifiedByStaff: (applicationId, staffUserId) =>
      invoke("markFacultyNotifiedByStaff", applicationId, staffUserId),
    markApplicationViewed: (applicationId, actorId) =>
      invoke("markApplicationViewed", applicationId, actorId),
    shortlistApplication: (applicationId, actorId) =>
      invoke("shortlistApplication", applicationId, actorId),
    declineApplication: (applicationId, actorId, reason) =>
      invoke("declineApplication", applicationId, actorId, reason),
    acceptApplication: (applicationId, actorId, acceptOpts) =>
      invoke("acceptApplication", applicationId, actorId, acceptOpts),
    listProposals: async (filter) => {
      let list = options.getSnapshot().proposals;
      if (filter?.studentId) {
        list = list.filter((p) => p.studentId === filter.studentId);
      }
      if (filter?.facultyId) {
        list = list.filter((p) => p.facultyId === filter.facultyId);
      }
      return list;
    },
    submitIdeaProposal: (input) => invoke("submitIdeaProposal", input),
    confirmProposalAppointment: (proposalId) =>
      invoke("confirmProposalAppointment", proposalId),
    requestProposalReschedule: (proposalId, studentId, note) =>
      invoke("requestProposalReschedule", proposalId, studentId, note),
    scheduleProposalMeeting: (proposalId, actorId, input) =>
      invoke("scheduleProposalMeeting", proposalId, actorId, input),
    acceptProposal: (proposalId, actorId) =>
      invoke("acceptProposal", proposalId, actorId),
    declineProposal: (proposalId, actorId, reason) =>
      invoke("declineProposal", proposalId, actorId, reason),
    cloneDeclinedProposal: (proposalId, studentId) =>
      invoke("cloneDeclinedProposal", proposalId, studentId),
    listChannels: async (filter) => {
      let list = options.getSnapshot().channels;
      if (filter?.userId) {
        list = list.filter(
          (c) =>
            c.studentId === filter.userId || c.facultyId === filter.userId
        );
      }
      return list;
    },
    getChannel: async (channelId) =>
      options.getSnapshot().channels.find((c) => c.id === channelId) ?? null,
    listChannelMessages: async (channelId) =>
      options.getSnapshot().channels.find((c) => c.id === channelId)
        ?.messages ?? [],
    sendChannelMessage: (input) => invoke("sendChannelMessage", input),
    addChannelLink: (input) => invoke("addChannelLink", input),
    removeChannelLink: (channelId, linkId, actorId) =>
      invoke("removeChannelLink", channelId, linkId, actorId),
    saveChannelScratchpad: (channelId, actorId, scratchpad) =>
      invoke("saveChannelScratchpad", channelId, actorId, scratchpad),
    markChannelRead: (channelId, actorId) =>
      invoke("markChannelRead", channelId, actorId),
    addOngoingStudent: (input) => invoke("addOngoingStudent", input),
    bindInvitedUserOnSignIn: async () => findActiveUser(),
    listNotifications: async (userId) =>
      options.getSnapshot().notifications.filter((n) => n.userId === userId),
    markNotificationRead: (notificationId) =>
      invoke("markNotificationRead", notificationId),
    markAllNotificationsRead: (userId) =>
      invoke("markAllNotificationsRead", userId),
    listAuditEvents: async (limit = 50) =>
      options.getSnapshot().auditEvents.slice(0, limit),
    listDemoEmails: async () => options.getSnapshot().demoEmails,
    markDemoEmailRead: (emailId) => invoke("markDemoEmailRead", emailId),
  };
}
