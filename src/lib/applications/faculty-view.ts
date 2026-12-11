import { evaluateApplicationEligibility } from "@/lib/applications/eligibility";
import type {
  Application,
  DemoSessionSnapshot,
  EligibilitySummary,
  Posting,
  StudentProfile,
} from "@/lib/types/domain";

export interface ApplicantRow {
  id: string;
  application: Application;
  posting: Posting;
  profile: StudentProfile;
  eligibility: EligibilitySummary;
}

export function buildApplicantRow(
  snapshot: DemoSessionSnapshot,
  application: Application
): ApplicantRow | null {
  const posting = snapshot.postings.find((p) => p.id === application.postingId);
  const profile = snapshot.studentProfiles[application.studentId];
  if (!posting || !profile) return null;
  return {
    id: application.id,
    application,
    posting,
    profile,
    eligibility: evaluateApplicationEligibility(
      application,
      posting,
      profile,
      snapshot.skills
    ),
  };
}

/**
 * Applicants strictly scoped to one faculty member, withdrawn excluded,
 * sorted by Eligibility Match % (highest first).
 */
export function buildFacultyApplicantRows(
  snapshot: DemoSessionSnapshot,
  facultyId: string
): ApplicantRow[] {
  return snapshot.applications
    .filter((a) => a.facultyId === facultyId && a.status !== "withdrawn")
    .map((a) => buildApplicantRow(snapshot, a))
    .filter((row): row is ApplicantRow => row !== null)
    .sort((a, b) => b.eligibility.score - a.eligibility.score);
}

export type ApplicantTab = "pending" | "shortlisted" | "accepted" | "declined" | "all";

export function matchesApplicantTab(
  status: Application["status"],
  tab: ApplicantTab
): boolean {
  switch (tab) {
    case "all":
      return true;
    case "pending":
      return status === "submitted" || status === "under_review";
    default:
      return status === tab;
  }
}
