export class SelfApprovalError extends Error {
  readonly code = "SELF_APPROVAL_BLOCKED";

  constructor() {
    super("You cannot review or approve your own application or proposal.");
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
