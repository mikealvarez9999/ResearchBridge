import { describe, expect, it } from "vitest";
import {
  isDemoMode,
  parseAllowedDomains,
  parseAllowedEmails,
  validateEnv,
} from "@/lib/env";
import { isSupavisorPoolerUrl, RUNTIME_POSTGRES_OPTIONS } from "@/db";
import { CANONICAL_COURSES_SEED, CANONICAL_SKILLS_SEED } from "@/db/seed/catalog";

describe("validateEnv and runtime safety guards", () => {
  it("throws immediately when DEMO_MODE=true and APP_ENV=pilot", () => {
    expect(() =>
      validateEnv({
        APP_ENV: "pilot",
        DEMO_MODE: "true",
        ALLOW_DEMO_DEPLOYMENT: "true",
      })
    ).toThrow(/DEMO_MODE.*pilot|pilot.*DEMO_MODE/i);
  });

  it("throws when APP_ENV=demo and DEMO_MODE=true without ALLOW_DEMO_DEPLOYMENT=true", () => {
    expect(() =>
      validateEnv({
        APP_ENV: "demo",
        DEMO_MODE: "true",
        ALLOW_DEMO_DEPLOYMENT: "false",
      })
    ).toThrow(/ALLOW_DEMO_DEPLOYMENT/i);
  });

  it("allows development mode with DEMO_MODE=true", () => {
    const parsed = validateEnv({
      APP_ENV: "development",
      DEMO_MODE: "true",
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    });

    expect(parsed.appEnv).toBe("development");
    expect(parsed.demoMode).toBe(true);
    expect(parsed.allowedDomains).toEqual(["iub.edu.bd"]);
  });

  it("allows demo deployment when ALLOW_DEMO_DEPLOYMENT=true", () => {
    const parsed = validateEnv({
      APP_ENV: "demo",
      DEMO_MODE: "true",
      ALLOW_DEMO_DEPLOYMENT: "true",
      DATABASE_URL: "postgresql://postgres:pass@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres",
      DIRECT_DATABASE_URL: "postgresql://postgres:pass@db.example.supabase.co:5432/postgres",
    });

    expect(parsed.appEnv).toBe("demo");
    expect(parsed.demoMode).toBe(true);
    expect(parsed.hasDatabaseUrl).toBe(true);
  });

  it("allows pilot mode only when DEMO_MODE is false", () => {
    const parsed = validateEnv({
      APP_ENV: "pilot",
      DEMO_MODE: "false",
      DATABASE_URL: "postgresql://postgres:pass@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres",
      DIRECT_DATABASE_URL: "postgresql://postgres:pass@db.example.supabase.co:5432/postgres",
      BETTER_AUTH_SECRET: "a-very-secure-random-secret-key-for-pilot",
      GOOGLE_CLIENT_ID: "google-client-id",
      GOOGLE_CLIENT_SECRET: "google-client-secret",
      RESEND_API_KEY: "re_test_123",
    });

    expect(parsed.appEnv).toBe("pilot");
    expect(parsed.demoMode).toBe(false);
    expect(isDemoMode({ DEMO_MODE: "false" })).toBe(false);
  });

  it("normalizes AUTH_ALLOWED_DOMAINS and AUTH_ALLOWED_EMAILS allowlists", () => {
    expect(parseAllowedDomains("IUB.EDU.BD, cs.iub.edu.bd ")).toEqual([
      "iub.edu.bd",
      "cs.iub.edu.bd",
    ]);
    expect(parseAllowedEmails("Examiner@External.edu, farhana@iub.edu.bd ")).toEqual([
      "examiner@external.edu",
      "farhana@iub.edu.bd",
    ]);
  });

  it("enforces Supavisor prepare=false runtime config and curated IUB CSE catalog size", () => {
    expect(RUNTIME_POSTGRES_OPTIONS.prepare).toBe(false);
    expect(
      isSupavisorPoolerUrl(
        "postgresql://postgres:pass@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres"
      )
    ).toBe(true);
    expect(
      isSupavisorPoolerUrl("postgresql://postgres:pass@db.example.supabase.co:5432/postgres")
    ).toBe(false);
    expect(CANONICAL_SKILLS_SEED.length + CANONICAL_COURSES_SEED.length).toBeGreaterThanOrEqual(85);
  });
});
