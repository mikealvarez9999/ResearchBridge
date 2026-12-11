export type GuardErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "ACCOUNT_SUSPENDED"
  | "ONBOARDING_REQUIRED"
  | "PENDING_VERIFICATION"
  | "SELF_APPROVAL_BLOCKED";

export class AuthGuardError extends Error {
  readonly code: GuardErrorCode;
  readonly statusCode: number;

  constructor(code: GuardErrorCode, message: string, statusCode: number = 403) {
    super(message);
    this.name = "AuthGuardError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export class SelfApprovalError extends AuthGuardError {
  constructor() {
    super(
      "SELF_APPROVAL_BLOCKED",
      "You cannot review or approve your own application or proposal.",
      403
    );
    this.name = "SelfApprovalError";
  }
}

/**
 * Blocks any actor who is also a student or supervisor on the record
 * being reviewed. Every approve/decline/clear action must call this.
 */
export function assertNoSelfApproval(
  actorId: string,
  parties: { studentIds?: string[]; supervisorIds?: string[] }
): void {
  const involved = [...(parties.studentIds ?? []), ...(parties.supervisorIds ?? [])];
  if (involved.includes(actorId)) {
    throw new SelfApprovalError();
  }
}
