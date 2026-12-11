export type AppEnv = "development" | "demo" | "pilot";

export interface ValidatedEnv {
  appEnv: AppEnv;
  demoMode: boolean;
  allowDemoDeployment: boolean;
  appUrl: string;
  databaseUrl: string;
  directDatabaseUrl: string;
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
  betterAuthSecret: string;
  betterAuthUrl: string;
  googleClientId: string;
  googleClientSecret: string;
  allowedDomains: string[];
  allowedEmails: string[];
  googleGenerativeAiApiKey: string;
  resendApiKey: string;
  emailFrom: string;
  hasDatabaseUrl: boolean;
  hasSupabaseStorage: boolean;
  hasGoogleOAuth: boolean;
  hasGeminiApiKey: boolean;
  hasResendApiKey: boolean;
}

type EnvRecord = Record<string, string | undefined>;

function parseBooleanFlag(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw.trim() === "") return fallback;
  const normalized = raw.trim().toLowerCase();
  if (normalized === "true" || normalized === "1" || normalized === "yes") {
    return true;
  }
  if (normalized === "false" || normalized === "0" || normalized === "no") {
    return false;
  }
  throw new Error(`Invalid boolean environment value: "${raw}". Expected "true" or "false".`);
}

function parseAppEnv(raw: string | undefined): AppEnv {
  const normalized = (raw ?? "development").trim().toLowerCase();
  if (normalized === "development" || normalized === "demo" || normalized === "pilot") {
    return normalized;
  }
  throw new Error(
    `Invalid APP_ENV "${raw}". Expected one of "development", "demo", or "pilot".`
  );
}

export function parseAllowedDomains(raw: string | undefined): string[] {
  const value = raw?.trim();
  if (!value) return ["iub.edu.bd"];
  return value
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export function parseAllowedEmails(raw: string | undefined): string[] {
  const value = raw?.trim();
  if (!value) return [];
  return value
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Server-only Demo Mode flag. Never inspect NEXT_PUBLIC_DEMO_MODE.
 */
export function isDemoMode(env: EnvRecord = process.env): boolean {
  const appEnv = parseAppEnv(env.APP_ENV);
  const defaultDemo = appEnv !== "pilot";
  return parseBooleanFlag(env.DEMO_MODE, defaultDemo);
}

/**
 * Validates runtime environment safety invariants.
 * Throws immediately if DEMO_MODE=true while APP_ENV=pilot, or if APP_ENV=demo
 * runs without ALLOW_DEMO_DEPLOYMENT=true.
 */
export function validateEnv(env: EnvRecord = process.env): ValidatedEnv {
  const appEnv = parseAppEnv(env.APP_ENV);
  const demoMode = isDemoMode(env);
  const allowDemoDeployment = parseBooleanFlag(env.ALLOW_DEMO_DEPLOYMENT, false);

  if (appEnv === "pilot" && demoMode) {
    throw new Error(
      "FATAL CONFIG ERROR: DEMO_MODE=true is forbidden when APP_ENV=pilot. Refusing to start."
    );
  }

  if (appEnv === "demo" && demoMode && !allowDemoDeployment) {
    throw new Error(
      "FATAL CONFIG ERROR: APP_ENV=demo with DEMO_MODE=true requires ALLOW_DEMO_DEPLOYMENT=true."
    );
  }

  const appUrl = env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
  const databaseUrl = env.DATABASE_URL?.trim() || "";
  const directDatabaseUrl = env.DIRECT_DATABASE_URL?.trim() || databaseUrl;
  const supabaseUrl =
    env.SUPABASE_URL?.trim() || env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const supabaseServiceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  const betterAuthSecret =
    env.BETTER_AUTH_SECRET?.trim() ||
    (demoMode ? "researchbridge-demo-local-secret-change-in-pilot" : "");
  const betterAuthUrl = env.BETTER_AUTH_URL?.trim() || appUrl;
  const googleClientId = env.GOOGLE_CLIENT_ID?.trim() || "";
  const googleClientSecret = env.GOOGLE_CLIENT_SECRET?.trim() || "";
  const googleGenerativeAiApiKey = env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() || "";
  const resendApiKey = env.RESEND_API_KEY?.trim() || "";
  const emailFrom =
    env.EMAIL_FROM?.trim() || "ResearchBridge IUB <noreply@researchbridge.example.com>";

  return {
    appEnv,
    demoMode,
    allowDemoDeployment,
    appUrl,
    databaseUrl,
    directDatabaseUrl,
    supabaseUrl,
    supabaseServiceRoleKey,
    betterAuthSecret,
    betterAuthUrl,
    googleClientId,
    googleClientSecret,
    allowedDomains: parseAllowedDomains(env.AUTH_ALLOWED_DOMAINS),
    allowedEmails: parseAllowedEmails(env.AUTH_ALLOWED_EMAILS),
    googleGenerativeAiApiKey,
    resendApiKey,
    emailFrom,
    hasDatabaseUrl: Boolean(databaseUrl),
    hasSupabaseStorage: Boolean(supabaseUrl && supabaseServiceRoleKey),
    hasGoogleOAuth: Boolean(googleClientId && googleClientSecret),
    hasGeminiApiKey: Boolean(googleGenerativeAiApiKey),
    hasResendApiKey: Boolean(resendApiKey),
  };
}

let cachedEnv: ValidatedEnv | null = null;

export function getEnv(): ValidatedEnv {
  if (!cachedEnv) {
    cachedEnv = validateEnv(process.env);
  }
  return cachedEnv;
}

export function resetEnvCacheForTests(): void {
  cachedEnv = null;
}
