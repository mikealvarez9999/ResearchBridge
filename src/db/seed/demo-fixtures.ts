import { eq } from "drizzle-orm";
import { getDb, type AppDatabase } from "@/db";
import {
  applications,
  auditEvents,
  channelLinks,
  channelMessages,
  demoEmails,
  demoSessions,
  ideaDrafts,
  ideaTeamMembers,
  notifications,
  postingSkills,
  postings,
  projectMembers,
  projects,
  proposalAppointments,
  proposalSubmissions,
  savedPostings,
  studentCourses,
  studentProfiles,
  studentSkills,
  users,
} from "@/db/schema";
import { seedCatalog } from "@/db/seed/catalog";
import { createSeedDemoSnapshot } from "@/lib/data/seed-fixtures";

export function demoScopedId(demoSessionId: string, rawId: string): string {
  const prefix = `${demoSessionId}::`;
  return rawId.startsWith(prefix) ? rawId : `${prefix}${rawId}`;
}

export function stripDemoScope(demoSessionId: string, scopedId: string): string {
  const prefix = `${demoSessionId}::`;
  return scopedId.startsWith(prefix) ? scopedId.slice(prefix.length) : scopedId;
}

/**
 * Seeds or resets a single isolated Demo Mode session inside PostgreSQL.
 * All primary keys are scoped to `demoSessionId` so concurrent testers
 * never collide on primary keys or leak state across sessions.
 */
export async function seedDemoSessionInDb(
  demoSessionId: string,
  db: AppDatabase = getDb(),
  options?: {
    skipDeleteIfNew?: boolean;
    activeRole?: "student" | "faculty" | "staff";
  }
): Promise<void> {
  await seedCatalog(db);
  const snapshot = createSeedDemoSnapshot(demoSessionId);
  const sid = (id: string) => demoScopedId(demoSessionId, id);

  await db.transaction(async (tx) => {
    if (!options?.skipDeleteIfNew) {
      // Clean prior rows for this demoSessionId cleanly (FK cascades handle children).
      await tx.delete(auditEvents).where(eq(auditEvents.demoSessionId, demoSessionId));
      await tx.delete(notifications).where(eq(notifications.demoSessionId, demoSessionId));
      await tx.delete(channelLinks).where(eq(channelLinks.demoSessionId, demoSessionId));
      await tx.delete(channelMessages).where(eq(channelMessages.demoSessionId, demoSessionId));
      await tx.delete(projects).where(eq(projects.demoSessionId, demoSessionId));
      await tx
        .delete(proposalSubmissions)
        .where(eq(proposalSubmissions.demoSessionId, demoSessionId));
      await tx.delete(ideaDrafts).where(eq(ideaDrafts.demoSessionId, demoSessionId));
      await tx.delete(applications).where(eq(applications.demoSessionId, demoSessionId));
      await tx.delete(postings).where(eq(postings.demoSessionId, demoSessionId));
      await tx.delete(users).where(eq(users.demoSessionId, demoSessionId));
      await tx.delete(demoSessions).where(eq(demoSessions.id, demoSessionId));
    }

    await tx.insert(demoSessions).values({
      id: demoSessionId,
      activeRole: options?.activeRole ?? snapshot.activeRole,
    });

    await tx.insert(users).values(
      snapshot.users.map((u) => {
        const faculty = snapshot.facultyProfiles[u.id];
        const staff = snapshot.staffProfiles[u.id];
        return {
          id: sid(u.id),
          demoSessionId,
          email: u.email.toLowerCase(),
          emailVerified: u.status === "active",
          name: u.name,
          iubId: u.iubId ?? null,
          primaryRole: u.role,
          status: u.status,
          isDemo: true,
          canProxyPost: u.role === "staff",
          canReviewDeptApps: u.role === "staff",
          acceptingStudents: faculty?.acceptingStudents ?? true,
          acceptingProposals: faculty?.acceptingProposals ?? true,
          department: u.department,
          designation:
            faculty?.designation ?? staff?.designation ?? u.title ?? null,
          officeRoom:
            faculty?.officeRoom ?? staff?.officeRoom ?? u.officeRoom ?? null,
          researchAreas: faculty?.researchAreas ?? [],
          typicalReplyWindow:
            faculty?.typicalReplyWindow ?? "Usually replies within 2 to 3 days",
          createdAt: new Date(u.createdAt),
        };
      })
    );

    const profileRows = Object.values(snapshot.studentProfiles);
    if (profileRows.length > 0) {
      await tx.insert(studentProfiles).values(
        profileRows.map((p) => ({
          userId: sid(p.userId),
          demoSessionId,
          iubId: p.iubId,
          bio: p.bio,
          cgpa: p.cgpa,
          semesterNumber: p.semesterNumber,
          hoursPerWeek: p.hoursPerWeek,
          researchInterests: p.researchInterests,
          githubUrl: p.githubUrl ?? null,
          linkedinUrl: p.linkedinUrl ?? null,
          cvUrl: p.cvUrl ?? null,
          emailNotificationsEnabled: p.emailNotificationsEnabled,
        }))
      );

      const skillPairs = profileRows.flatMap((p) =>
        p.skillIds.map((skillId) => ({
          userId: sid(p.userId),
          skillId,
        }))
      );
      if (skillPairs.length > 0) {
        await tx.insert(studentSkills).values(skillPairs);
      }

      const coursePairs = profileRows.flatMap((p) =>
        p.completedCourses.map((courseCode) => ({
          userId: sid(p.userId),
          courseCode,
        }))
      );
      if (coursePairs.length > 0) {
        await tx.insert(studentCourses).values(coursePairs);
      }
    }

    if (snapshot.postings.length > 0) {
      await tx.insert(postings).values(
        snapshot.postings.map((p) => ({
          id: sid(p.id),
          demoSessionId,
          facultyId: sid(p.facultyId),
          postedByStaffId: p.postedByStaffId ? sid(p.postedByStaffId) : null,
          proxyChannel: p.proxyChannel ?? null,
          proxyReference: p.proxyReference ?? null,
          semester: "Spring 2027",
          title: p.title,
          type: p.type,
          stage: p.stage,
          description: p.description,
          responsibilities: p.responsibilities,
          openings: p.openings,
          filledCount: p.filledCount,
          hoursPerWeek: p.hoursPerWeek,
          duration: p.duration,
          fundingType: p.fundingType,
          authorshipPlan: p.authorshipPlan,
          requiredCourses: p.requiredCourses,
          minCgpa: p.minCgpa ?? null,
          applyBy: p.applyBy,
          referenceUrl: p.referenceUrl ?? null,
          status: p.status,
          circularPdfPath: p.circularPdf?.path ?? null,
          circularPdfName: p.circularPdf?.name ?? null,
          circularPdfSizeBytes: p.circularPdf?.sizeBytes ?? null,
          circularPdfUploadedAt: p.circularPdf
            ? new Date(p.circularPdf.uploadedAt)
            : null,
          createdAt: new Date(p.createdAt),
          updatedAt: new Date(p.updatedAt),
        }))
      );

      const postingSkillRows = snapshot.postings.flatMap((p) => [
        ...p.requiredSkillIds.map((skillId) => ({
          postingId: sid(p.id),
          skillId,
          requirementLevel: "required" as const,
        })),
        ...p.preferredSkillIds.map((skillId) => ({
          postingId: sid(p.id),
          skillId,
          requirementLevel: "preferred" as const,
        })),
      ]);
      if (postingSkillRows.length > 0) {
        await tx.insert(postingSkills).values(postingSkillRows);
      }
    }

    const savedRows = Object.entries(snapshot.savedPostingIdsByStudent).flatMap(
      ([studentId, postingIds]) =>
        postingIds.map((postingId) => ({
          studentId: sid(studentId),
          postingId: sid(postingId),
        }))
    );
    if (savedRows.length > 0) {
      await tx.insert(savedPostings).values(savedRows);
    }

    if (snapshot.applications.length > 0) {
      await tx.insert(applications).values(
        snapshot.applications.map((a) => ({
          id: sid(a.id),
          demoSessionId,
          postingId: sid(a.postingId),
          studentId: sid(a.studentId),
          motivation: a.motivation,
          relevantExperience: a.relevantExperience,
          portfolioUrl: a.portfolioUrl ?? null,
          hoursPerWeek: a.hoursPerWeek,
          status: a.status,
          enrolmentType: a.enrolmentType ?? null,
          exceptionalReason: a.exceptionalReason ?? null,
          facultyMessage: a.facultyMessage ?? null,
          firstViewedByFacultyAt: a.firstViewedByFacultyAt
            ? new Date(a.firstViewedByFacultyAt)
            : null,
          facultyNotifiedByStaffAt: a.facultyNotifiedByStaffAt
            ? new Date(a.facultyNotifiedByStaffAt)
            : null,
          eligibilityTier: a.eligibilityTier,
          eligibilityScore: a.eligibilityScore,
          matchedSkillsCount: a.matchedSkillsCount,
          requiredSkillsCount: a.requiredSkillsCount,
          channelId: a.channelId ? sid(a.channelId) : null,
          decidedAt: a.decidedAt ? new Date(a.decidedAt) : null,
          createdAt: new Date(a.createdAt),
          updatedAt: new Date(a.decidedAt ?? a.createdAt),
        }))
      );
    }

    if (snapshot.proposals.length > 0) {
      await tx.insert(ideaDrafts).values(
        snapshot.proposals.map((prop) => ({
          id: sid(prop.draftId),
          demoSessionId,
          authorStudentId: sid(prop.studentId),
          title: prop.title,
          problem: prop.problem,
          approach: prop.approach,
          expectedOutcome: prop.expectedOutcome,
          supportingUrl: prop.supportingUrl ?? null,
          teammateIubIds: prop.teammateIubIds,
          availabilitySummary: prop.availabilitySummary,
          availabilitySlots: [],
          updatedAt: new Date(prop.updatedAt),
        }))
      );

      const teamInvites = snapshot.proposals.flatMap((prop) =>
        prop.teammateIubIds.map((iubId) => ({
          ideaDraftId: sid(prop.draftId),
          invitedEmail: `${iubId}@iub.edu.bd`,
          resolvedUserId: null,
          inviteStatus: "pending" as const,
        }))
      );
      if (teamInvites.length > 0) {
        await tx.insert(ideaTeamMembers).values(teamInvites);
      }

      await tx.insert(proposalSubmissions).values(
        snapshot.proposals.map((prop) => ({
          id: sid(prop.id),
          demoSessionId,
          ideaDraftId: sid(prop.draftId),
          studentId: sid(prop.studentId),
          facultyId: sid(prop.facultyId),
          title: prop.title,
          problem: prop.problem,
          approach: prop.approach,
          expectedOutcome: prop.expectedOutcome,
          supportingUrl: prop.supportingUrl ?? null,
          teammateIubIds: prop.teammateIubIds,
          availabilitySummary: prop.availabilitySummary,
          status: prop.status,
          facultyMessage: prop.facultyMessage ?? null,
          channelId: prop.channelId ? sid(prop.channelId) : null,
          createdAt: new Date(prop.createdAt),
          updatedAt: new Date(prop.updatedAt),
        }))
      );

      const appointments = snapshot.proposals.flatMap((prop) =>
        prop.appointment
          ? [
              {
                id: sid(prop.appointment.id),
                submissionId: sid(prop.id),
                proposedDate: prop.appointment.proposedDate,
                proposedTime: prop.appointment.proposedTime,
                durationMinutes: prop.appointment.durationMinutes,
                meetingType: prop.appointment.meetingType,
                locationOrUrl: prop.appointment.locationOrUrl,
                note: prop.appointment.note ?? null,
                status: prop.appointment.status,
              },
            ]
          : []
      );
      if (appointments.length > 0) {
        await tx.insert(proposalAppointments).values(appointments);
      }
    }

    if (snapshot.channels.length > 0) {
      await tx.insert(projects).values(
        snapshot.channels.map((c) => ({
          id: sid(c.id),
          demoSessionId,
          title: c.title,
          type: c.type,
          semester: c.semester,
          origin: c.origin,
          exceptionalReason: c.exceptionalReason ?? null,
          stage: c.stage,
          status: c.status,
          nextMeetingLabel: c.nextMeetingLabel ?? null,
          pinnedDecisions: c.pinnedDecisions,
          scratchpad: c.scratchpad ?? "",
          unreadByUserId: c.unreadByUserId ?? {
            [sid(c.facultyId)]: c.unreadCount,
            [sid(c.studentId)]: 0,
          },
          createdAt: new Date(c.updatedAt),
          updatedAt: new Date(c.updatedAt),
        }))
      );

      await tx.insert(projectMembers).values(
        snapshot.channels.flatMap((c) => [
          {
            projectId: sid(c.id),
            userId: sid(c.facultyId),
            role: "supervisor" as const,
            addedBy: sid(c.facultyId),
          },
          {
            projectId: sid(c.id),
            userId: sid(c.studentId),
            role: "student" as const,
            addedBy: sid(c.facultyId),
          },
        ])
      );

      const msgs = snapshot.channels.flatMap((c) =>
        c.messages.map((m) => ({
          id: sid(m.id),
          demoSessionId,
          projectId: sid(c.id),
          senderId: sid(m.senderId),
          body: m.body,
          createdAt: new Date(m.createdAt),
        }))
      );
      if (msgs.length > 0) {
        await tx.insert(channelMessages).values(msgs);
      }

      const links = snapshot.channels.flatMap((c) =>
        c.links.map((l) => ({
          id: sid(l.id),
          demoSessionId,
          projectId: sid(c.id),
          addedById: sid(
            l.addedByName === c.facultyName ? c.facultyId : c.studentId
          ),
          label: l.label,
          url: l.url,
          hostDomain: l.hostDomain,
          category: l.category,
          createdAt: new Date(l.createdAt),
        }))
      );
      if (links.length > 0) {
        await tx.insert(channelLinks).values(links);
      }
    }

    if (snapshot.notifications.length > 0) {
      await tx.insert(notifications).values(
        snapshot.notifications.map((n) => ({
          id: sid(n.id),
          demoSessionId,
          userId: sid(n.userId),
          category: n.category,
          title: n.title,
          body: n.body,
          actionUrl: n.actionUrl,
          isRead: n.isRead,
          createdAt: new Date(n.createdAt),
        }))
      );
    }

    if (snapshot.demoEmails.length > 0) {
      await tx.insert(demoEmails).values(
        snapshot.demoEmails.map((m) => ({
          id: sid(m.id),
          demoSessionId,
          toEmail: m.toEmail,
          toName: m.toName,
          subject: m.subject,
          paragraphs: m.paragraphs,
          htmlBody: m.htmlBody,
          textBody: m.textBody,
          deepLinkUrl: m.deepLinkUrl,
          triggeredByEvent: m.triggeredByEvent,
          isRead: m.isRead,
          createdAt: new Date(m.createdAt),
        }))
      );
    }

    if (snapshot.auditEvents.length > 0) {
      await tx.insert(auditEvents).values(
        snapshot.auditEvents.map((e) => ({
          id: sid(e.id),
          demoSessionId,
          actorId: sid(e.actorId),
          action: e.action,
          summary: e.summary,
          targetType: e.targetType,
          targetId: sid(e.targetId),
          metadata: {},
          createdAt: new Date(e.createdAt),
        }))
      );
    }
  });
}
