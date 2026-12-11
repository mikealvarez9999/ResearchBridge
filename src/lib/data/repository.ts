import type {
  Application,
  AppNotification,
  AuditEvent,
  ChannelLink,
  ChannelMessage,
  CircularPdfAttachment,
  CourseCatalogItem,
  DemoEmail,
  FacultyProfile,
  FundingType,
  IdeaProposal,
  Posting,
  PostingStatus,
  PostingType,
  ProjectStage,
  ProxyChannel,
  ResearchChannel,
  SkillCatalogItem,
  StaffProfile,
  StudentProfile,
  UserProfile,
  UserRole,
} from "@/lib/types/domain";

export interface FacultyAvailabilityPatch {
  acceptingStudents?: boolean;
  acceptingProposals?: boolean;
}

export interface FacultyProfilePatch {
  name?: string;
  designation?: string;
  officeRoom?: string;
  education?: string;
  researchAreas?: string[];
}

export interface StudentOnboardingPatch {
  semesterNumber: number;
  cgpa: number;
  hoursPerWeek: number;
  skillIds: string[];
  completedCourses: string[];
  researchInterests: string[];
  bio?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  cvUrl?: string;
  emailNotificationsEnabled?: boolean;
}

export interface SubmitApplicationInput {
  postingId: string;
  studentId: string;
  motivation: string;
  relevantExperience: string;
  portfolioUrl?: string;
  hoursPerWeek: number;
}

export interface SubmitProposalInput {
  draftId: string;
  studentId: string;
  facultyId: string;
  title: string;
  problem: string;
  approach: string;
  expectedOutcome: string;
  supportingUrl?: string;
  teammateIubIds: string[];
  availabilitySummary: string;
}

export interface ClonedProposalDraft {
  draftId: string;
  clonedFromProposalId: string;
  previousFacultyId: string;
  previousFacultyName: string;
  title: string;
  problem: string;
  approach: string;
  expectedOutcome: string;
  supportingUrl?: string;
  teammateIubIds: string[];
  availabilitySummary: string;
}

export interface CreatePostingInput {
  actorId: string;
  facultyId: string;
  postedByStaffId?: string;
  proxyChannel?: ProxyChannel;
  proxyReference?: string;
  emailFacultyCopy?: boolean;
  title: string;
  type: PostingType;
  stage: ProjectStage;
  description: string;
  responsibilities: string[];
  openings: number;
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
  circularPdf?: CircularPdfAttachment;
  status: "draft" | "open";
}

export interface UpdatePostingInput {
  actorId: string;
  title?: string;
  type?: PostingType;
  stage?: ProjectStage;
  description?: string;
  responsibilities?: string[];
  openings?: number;
  hoursPerWeek?: number;
  duration?: string;
  fundingType?: FundingType;
  authorshipPlan?: string;
  requiredCourses?: string[];
  minCgpa?: number | null;
  requiredSkillIds?: string[];
  preferredSkillIds?: string[];
  applyBy?: string;
  referenceUrl?: string | null;
  circularPdf?: CircularPdfAttachment | null;
  status?: PostingStatus;
}

export interface AcceptApplicationOptions {
  enrolmentType: "standard" | "exceptional";
  exceptionalReason?: string;
  allowOverCapacity?: boolean;
}

export interface ScheduleProposalInput {
  date: string;
  time: string;
  durationMinutes: number;
  meetingType: "in_person" | "online";
  locationOrUrl: string;
  message?: string;
}

export interface AddOngoingStudentInput {
  actorId: string;
  studentIdentifier: string;
  studentName?: string;
  projectTitle: string;
  type: PostingType;
  stage: ProjectStage;
  startSemester: string;
  notes?: string;
}

export interface SendChannelMessageInput {
  channelId: string;
  senderId: string;
  body: string;
}

export interface AddChannelLinkInput {
  channelId: string;
  actorId: string;
  label: string;
  url: string;
  category: ChannelLink["category"];
}

/**
 * Typed Repository Data & Action Contract.
 * Backed by DemoStoreRepository in Phases 1-3 and DrizzleRepository in Phase 4
 * so UI components never depend directly on storage mechanics.
 */
export interface ResearchBridgeRepository {
  getSessionId(): string;

  // Identity & Demo Role Switching
  getActiveUser(): Promise<UserProfile>;
  switchDemoRole(role: UserRole): Promise<UserProfile>;
  resetDemoData(): Promise<void>;

  // Curated IUB CSE Catalogs
  listSkills(): Promise<SkillCatalogItem[]>;
  listCourses(): Promise<CourseCatalogItem[]>;

  // Profiles & Directory
  getStudentProfile(userId: string): Promise<StudentProfile | null>;
  updateStudentOnboarding(
    userId: string,
    patch: StudentOnboardingPatch
  ): Promise<StudentProfile>;
  getFacultyProfile(userId: string): Promise<FacultyProfile | null>;
  listFaculty(): Promise<FacultyProfile[]>;
  updateFacultyAvailability(
    facultyId: string,
    patch: FacultyAvailabilityPatch
  ): Promise<FacultyProfile>;
  updateFacultyProfile(
    facultyId: string,
    patch: FacultyProfilePatch
  ): Promise<FacultyProfile>;
  getStaffProfile(userId: string): Promise<StaffProfile | null>;

  // Postings & Saved Bookmarks
  listPostings(filter?: {
    status?: Posting["status"];
    facultyId?: string;
  }): Promise<Posting[]>;
  getPostingById(postingId: string): Promise<Posting | null>;
  createPosting(input: CreatePostingInput): Promise<Posting>;
  updatePosting(postingId: string, patch: UpdatePostingInput): Promise<Posting>;
  closePosting(postingId: string, actorId: string): Promise<Posting>;
  listSavedPostingIds(studentId: string): Promise<string[]>;
  toggleSavedPosting(studentId: string, postingId: string): Promise<boolean>;

  // Applications
  listApplications(filter?: {
    studentId?: string;
    facultyId?: string;
    postingId?: string;
  }): Promise<Application[]>;
  submitApplication(input: SubmitApplicationInput): Promise<Application>;
  withdrawApplication(
    applicationId: string,
    studentId: string
  ): Promise<Application>;
  markFacultyNotifiedByStaff(
    applicationId: string,
    staffUserId: string
  ): Promise<Application>;
  markApplicationViewed(
    applicationId: string,
    actorId: string
  ): Promise<Application>;
  shortlistApplication(
    applicationId: string,
    actorId: string
  ): Promise<Application>;
  declineApplication(
    applicationId: string,
    actorId: string,
    reason?: string
  ): Promise<Application>;
  acceptApplication(
    applicationId: string,
    actorId: string,
    options: AcceptApplicationOptions
  ): Promise<Application>;

  // Idea Proposals
  listProposals(filter?: {
    studentId?: string;
    facultyId?: string;
  }): Promise<IdeaProposal[]>;
  submitIdeaProposal(input: SubmitProposalInput): Promise<IdeaProposal>;
  confirmProposalAppointment(proposalId: string): Promise<IdeaProposal>;
  requestProposalReschedule(
    proposalId: string,
    studentId: string,
    note: string
  ): Promise<IdeaProposal>;
  scheduleProposalMeeting(
    proposalId: string,
    actorId: string,
    input: ScheduleProposalInput
  ): Promise<IdeaProposal>;
  acceptProposal(proposalId: string, actorId: string): Promise<IdeaProposal>;
  declineProposal(
    proposalId: string,
    actorId: string,
    reason?: string
  ): Promise<IdeaProposal>;
  cloneDeclinedProposal(
    proposalId: string,
    studentId: string
  ): Promise<ClonedProposalDraft>;

  // Faculty-Student Communication Channels & Ongoing Student Intake
  listChannels(filter?: {
    userId?: string;
    role?: UserRole;
  }): Promise<ResearchChannel[]>;
  getChannel(channelId: string, actorId: string): Promise<ResearchChannel | null>;
  listChannelMessages(
    channelId: string,
    actorId: string
  ): Promise<ChannelMessage[]>;
  sendChannelMessage(input: SendChannelMessageInput): Promise<ChannelMessage>;
  addChannelLink(input: AddChannelLinkInput): Promise<ChannelLink>;
  removeChannelLink(
    channelId: string,
    linkId: string,
    actorId: string
  ): Promise<void>;
  saveChannelScratchpad(
    channelId: string,
    actorId: string,
    scratchpad: string
  ): Promise<ResearchChannel>;
  markChannelRead(channelId: string, actorId: string): Promise<void>;
  addOngoingStudent(input: AddOngoingStudentInput): Promise<ResearchChannel>;
  bindInvitedUserOnSignIn(email: string, name?: string): Promise<UserProfile>;

  // Notifications, Audit & Demo Mail Inspector
  listNotifications(userId: string): Promise<AppNotification[]>;
  markNotificationRead(notificationId: string): Promise<void>;
  markAllNotificationsRead(userId: string): Promise<void>;
  listAuditEvents(limit?: number): Promise<AuditEvent[]>;
  listDemoEmails(): Promise<DemoEmail[]>;
  markDemoEmailRead(emailId: string): Promise<void>;
}
