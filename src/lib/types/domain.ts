export type UserRole = "student" | "faculty" | "staff";

export type UserAccountStatus =
  | "invited"
  | "pending_verification"
  | "onboarding"
  | "active"
  | "suspended";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserAccountStatus;
  department: string;
  iubId?: string | null;
  isDemo: boolean;
  canProxyPost: boolean;
  canReviewDeptApps: boolean;
}

export type SkillCategory =
  | "AI/ML"
  | "Systems"
  | "HCI"
  | "Web/Mobile"
  | "IoT/Hardware"
  | "Theory"
  | "Tools";

export interface SkillCatalogItem {
  id: string;
  slug: string;
  label: string;
  category: SkillCategory;
  aliases: string[];
  isCurated: boolean;
}

export interface CourseCatalogItem {
  code: string;
  displayCode?: string;
  title: string;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserAccountStatus;
  department: string;
  iubId?: string;
  title?: string;
  officeRoom?: string;
  isDemo: boolean;
  createdAt: string;
}

export interface StudentProfile {
  userId: string;
  iubId: string;
  bio: string;
  cgpa: number;
  semesterNumber: number;
  hoursPerWeek: number;
  researchInterests: string[];
  skillIds: string[];
  completedCourses: string[];
  githubUrl?: string;
  linkedinUrl?: string;
  cvUrl?: string;
  emailNotificationsEnabled: boolean;
}

export interface FacultyProfile {
  userId: string;
  name: string;
  email: string;
  designation: string;
  officeRoom: string;
  education?: string;
  researchAreas: string[];
  acceptingStudents: boolean;
  acceptingProposals: boolean;
  typicalReplyWindow: string;
}

export interface StaffProfile {
  userId: string;
  name: string;
  email: string;
  designation: string;
  officeRoom: string;
}

export type PostingType =
  | "thesis"
  | "senior_project"
  | "research_assistant"
  | "volunteer";

export type ProjectStage =
  | "just_starting"
  | "literature_review"
  | "data_collection"
  | "implementation"
  | "writing";

export type FundingType = "unpaid_credit" | "paid" | "volunteer";

export type PostingStatus = "draft" | "open" | "filled" | "closed";

export type ProxyChannel = "email" | "in_person";

export interface CircularPdfAttachment {
  path: string;
  name: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface Posting {
  id: string;
  facultyId: string;
  facultyName: string;
  facultyDesignation: string;
  postedByStaffId?: string;
  postedByStaffName?: string;
  proxyChannel?: ProxyChannel;
  proxyReference?: string;
  title: string;
  type: PostingType;
  stage: ProjectStage;
  description: string;
  responsibilities: string[];
  openings: number;
  filledCount: number;
  hoursPerWeek: number;
  duration: string;
  fundingType: FundingType;
  authorshipPlan: string;
  requiredCourses: string[];
  minCgpa?: number;
  requiredSkillIds: string[];
  preferredSkillIds: string[];
  applyBy: string;
  referenceUrl?: string;
  status: PostingStatus;
  circularPdf?: CircularPdfAttachment;
  createdAt: string;
  updatedAt: string;
}

export type EligibilityTier = "eligible" | "partial" | "unmet";

export interface EligibilityCriterion {
  key: "cgpa" | "courses" | "required_skills" | "preferred_skills" | "hours";
  label: string;
  status: "met" | "partial" | "unmet";
  detail: string;
}

export interface EligibilitySummary {
  score: number;
  tier: EligibilityTier;
  requiredSkillsMatched: number;
  requiredSkillsTotal: number;
  preferredSkillsMatched: number;
  preferredSkillsTotal: number;
  matchedSkillLabels: string[];
  missingSkillLabels: string[];
  criteria: EligibilityCriterion[];
  missingRequired: string[];
  summary: string;
}

export type ApplicationStatus =
  | "submitted"
  | "under_review"
  | "shortlisted"
  | "accepted"
  | "declined"
  | "withdrawn";

export type EnrolmentType = "standard" | "exceptional";

export interface Application {
  id: string;
  postingId: string;
  postingTitle: string;
  facultyId: string;
  facultyName: string;
  studentId: string;
  studentName: string;
  studentIubId: string;
  studentCgpa: number;
  studentSemester: number;
  motivation: string;
  relevantExperience: string;
  portfolioUrl?: string;
  hoursPerWeek: number;
  status: ApplicationStatus;
  enrolmentType?: EnrolmentType;
  exceptionalReason?: string;
  facultyMessage?: string;
  firstViewedByFacultyAt?: string;
  facultyNotifiedByStaffAt?: string;
  waitingDays: number;
  eligibilityTier: EligibilityTier;
  eligibilityScore: number;
  matchedSkillsCount: number;
  requiredSkillsCount: number;
  channelId?: string;
  createdAt: string;
  decidedAt?: string;
}

export type ProposalStatus =
  | "sent"
  | "viewed"
  | "appointment_offered"
  | "appointment_confirmed"
  | "reschedule_requested"
  | "meeting_held"
  | "accepted"
  | "declined";

export interface ProposalAppointment {
  id: string;
  proposedDate: string;
  proposedTime: string;
  durationMinutes: number;
  meetingType: "in_person" | "online";
  locationOrUrl: string;
  note?: string;
  status: "offered" | "confirmed" | "reschedule_requested" | "completed" | "cancelled";
}

export interface IdeaProposal {
  id: string;
  draftId: string;
  studentId: string;
  studentName: string;
  studentIubId: string;
  facultyId: string;
  facultyName: string;
  title: string;
  problem: string;
  approach: string;
  expectedOutcome: string;
  supportingUrl?: string;
  teammateIubIds: string[];
  availabilitySummary: string;
  status: ProposalStatus;
  facultyMessage?: string;
  appointment?: ProposalAppointment;
  channelId?: string;
  createdAt: string;
  updatedAt: string;
}

export type ProjectOrigin =
  | "accepted_application"
  | "exceptional_enrolment"
  | "accepted_proposal"
  | "ongoing_research";

export interface ChannelMessage {
  id: string;
  channelId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  body: string;
  createdAt: string;
}

export interface ChannelLink {
  id: string;
  label: string;
  url: string;
  hostDomain: string;
  category: "code" | "dataset" | "document" | "design" | "other";
  addedByName: string;
  createdAt: string;
}

export interface ResearchChannel {
  id: string;
  title: string;
  type: PostingType;
  semester: string;
  origin: ProjectOrigin;
  exceptionalReason?: string;
  stage: ProjectStage;
  status: "active" | "completed";
  facultyId: string;
  facultyName: string;
  studentId: string;
  studentName: string;
  studentIubId: string;
  studentAccountStatus: UserAccountStatus;
  nextMeetingLabel?: string;
  pinnedDecisions: string[];
  scratchpad?: string;
  links: ChannelLink[];
  messages: ChannelMessage[];
  unreadCount: number;
  unreadByUserId?: Record<string, number>;
  updatedAt: string;
}

export type NotificationCategory =
  | "applications"
  | "proposals"
  | "channels"
  | "postings";

export interface AppNotification {
  id: string;
  userId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  actionUrl: string;
  isRead: boolean;
  createdAt: string;
}

export interface DemoEmail {
  id: string;
  toEmail: string;
  toName: string;
  subject: string;
  paragraphs: string[];
  htmlBody: string;
  textBody: string;
  deepLinkUrl: string;
  triggeredByEvent: string;
  createdAt: string;
  isRead: boolean;
}

export interface AuditEvent {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  summary: string;
  targetType: "posting" | "application" | "proposal" | "channel";
  targetId: string;
  createdAt: string;
}

export interface DemoSessionSnapshot {
  sessionId: string;
  activeRole: UserRole;
  users: UserProfile[];
  studentProfiles: Record<string, StudentProfile>;
  facultyProfiles: Record<string, FacultyProfile>;
  staffProfiles: Record<string, StaffProfile>;
  skills: SkillCatalogItem[];
  courses: CourseCatalogItem[];
  postings: Posting[];
  savedPostingIdsByStudent: Record<string, string[]>;
  applications: Application[];
  proposals: IdeaProposal[];
  channels: ResearchChannel[];
  notifications: AppNotification[];
  demoEmails: DemoEmail[];
  auditEvents: AuditEvent[];
}
