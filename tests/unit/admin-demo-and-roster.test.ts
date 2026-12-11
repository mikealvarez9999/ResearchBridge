import { describe, expect, it } from "vitest";
import iubCseRoster from "@/db/seed/iub-cse-roster.json";
import {
  decodeAdminDemoToken,
  decodeAdminDemoVerifiedToken,
  encodeAdminDemoToken,
  encodeAdminDemoVerifiedToken,
  isAdminEmail,
  verifyDemoAdminSecret,
} from "@/lib/auth/admin-demo";

describe("Admin-only Demo Sandbox & IUB CSE Faculty Roster", () => {
  it("authorizes only ADMIN_EMAILS and blocks pilot testing users", () => {
    const env = { ADMIN_EMAILS: "owner@iub.edu.bd, lead@iub.edu.bd" };
    expect(isAdminEmail("owner@iub.edu.bd", env)).toBe(true);
    expect(isAdminEmail("OWNER@IUB.EDU.BD", env)).toBe(true);
    expect(isAdminEmail("pilot.student@iub.edu.bd", env)).toBe(false);
    expect(isAdminEmail(null, env)).toBe(false);
    expect(isAdminEmail("owner@iub.edu.bd", {})).toBe(false);
  });

  it("verifies DEMO_ADMIN_SECRET safely and rejects empty/wrong passphrases", () => {
    const env = { DEMO_ADMIN_SECRET: "super-secret-passphrase" };
    expect(verifyDemoAdminSecret("super-secret-passphrase", env)).toBe(true);
    expect(verifyDemoAdminSecret("wrong-passphrase", env)).toBe(false);
    expect(verifyDemoAdminSecret("super-secret-passphrase", {})).toBe(false);
  });

  it("signs and verifies rb_admin_demo tokens and rejects tampered payloads", () => {
    const token = encodeAdminDemoToken({
      demoSessionId: "admin-demo-123456",
      role: "faculty",
      issuedBy: "owner@iub.edu.bd",
      exp: Date.now() + 60_000,
    });
    const decoded = decodeAdminDemoToken(token);
    expect(decoded).toMatchObject({
      demoSessionId: "admin-demo-123456",
      role: "faculty",
      issuedBy: "owner@iub.edu.bd",
    });

    const tampered = `${token.slice(0, -4)}xxxx`;
    expect(decodeAdminDemoToken(tampered)).toBeNull();
  });

  it("signs and verifies passphrase-verification tokens separately from account tokens", () => {
    const verifiedToken = encodeAdminDemoVerifiedToken("owner@iub.edu.bd");
    expect(decodeAdminDemoVerifiedToken(verifiedToken)).toMatchObject({
      verified: true,
      issuedBy: "owner@iub.edu.bd",
    });
    expect(decodeAdminDemoToken(verifiedToken)).toBeNull();
  });

  it("contains real IUB CSE faculty members in iub-cse-roster.json", () => {
    const faculty = (iubCseRoster as Array<{ role: string; name: string }>).filter(
      (entry) => entry.role === "faculty"
    );
    expect(faculty.length).toBeGreaterThanOrEqual(30);
    expect(
      faculty.some((f) => f.name.includes("Mahbubur Rahman"))
    ).toBe(true);
  });
});
