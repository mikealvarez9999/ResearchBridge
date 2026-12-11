import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { and, eq, isNull } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { users } from "@/db/schema";
import {
  extractIubStudentId,
  isAllowedGoogleAccount,
  resolveUserLifecycleOnSignIn,
} from "@/lib/auth/onboarding";
import { getEnv } from "@/lib/env";

function createBetterAuthInstance() {
  const env = getEnv();
  const db = getDb();

  return betterAuth({
    secret: env.betterAuthSecret,
    baseURL: env.betterAuthUrl,
    database: drizzleAdapter(db, {
      provider: "pg",
      usePlural: true,
      schema: {
        users: schema.users,
        sessions: schema.sessions,
        accounts: schema.accounts,
        verifications: schema.verifications,
      },
    }),
    plugins: [nextCookies()],
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["google"],
      },
    },
    socialProviders: env.hasGoogleOAuth
      ? {
          google: {
            clientId: env.googleClientId,
            clientSecret: env.googleClientSecret,
            hd: env.allowedDomains.length === 1 ? env.allowedDomains[0] : undefined,
            prompt: "select_account",
          },
        }
      : undefined,
    user: {
      additionalFields: {
        primaryRole: {
          type: "string",
          required: false,
          defaultValue: "student",
        },
        status: {
          type: "string",
          required: false,
          defaultValue: "onboarding",
        },
        iubId: {
          type: "string",
          required: false,
        },
        department: {
          type: "string",
          required: false,
          defaultValue: "CSE",
        },
        canProxyPost: {
          type: "boolean",
          required: false,
          defaultValue: false,
        },
        canReviewDeptApps: {
          type: "boolean",
          required: false,
          defaultValue: false,
        },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const email = String(user.email ?? "").trim().toLowerCase();
            const domainCheck = isAllowedGoogleAccount({
              email,
              emailVerified: Boolean(user.emailVerified),
              allowedDomains: env.allowedDomains,
              allowedEmails: env.allowedEmails,
            });
            if (!domainCheck.allowed) {
              throw new APIError("FORBIDDEN", { message: domainCheck.reason });
            }

            // Check for pre-invited ongoing student (e.g. 2210345@iub.edu.bd) or pre-provisioned faculty/staff.
            const invitedRows = await db
              .select()
              .from(users)
              .where(and(eq(users.email, email), isNull(users.demoSessionId)))
              .limit(1);

            const resolution = resolveUserLifecycleOnSignIn({
              email,
              name: user.name,
              existingUser: invitedRows[0]
                ? {
                    id: invitedRows[0].id,
                    email: invitedRows[0].email,
                    name: invitedRows[0].name,
                    primaryRole: invitedRows[0].primaryRole,
                    status: invitedRows[0].status,
                    iubId: invitedRows[0].iubId,
                  }
                : null,
            });

            if (resolution.action === "blocked_suspended") {
              throw new APIError("FORBIDDEN", {
                message: "Your ResearchBridge account is suspended. Contact the CSE Office.",
              });
            }

            if (resolution.action === "blocked_unprovisioned") {
              throw new APIError("FORBIDDEN", {
                message:
                  "Faculty and staff accounts are provisioned by the ResearchBridge administrator. Please contact your administrator to create your profile.",
              });
            }

            if (resolution.action === "bind_invited" && invitedRows[0]) {
              // Auto-bind pre-invited account by upgrading its status and reusing its ID if supported,
              // or removing the placeholder invite after transferring references.
              await db
                .update(users)
                .set({
                  name: user.name || invitedRows[0].name,
                  emailVerified: true,
                  status: resolution.nextStatus,
                  iubId: resolution.iubId,
                  updatedAt: new Date(),
                })
                .where(eq(users.id, invitedRows[0].id));
              return false;
            }

            return {
              data: {
                ...user,
                email,
                primaryRole: resolution.primaryRole,
                status: resolution.nextStatus,
                iubId: resolution.iubId,
                department: "CSE",
              },
            };
          },
        },
      },
      session: {
        create: {
          before: async (session) => {
            const rows = await db
              .select()
              .from(users)
              .where(and(eq(users.id, session.userId), isNull(users.demoSessionId)))
              .limit(1);
            const existing = rows[0];
            if (!existing) return;

            if (existing.status === "suspended") {
              throw new APIError("FORBIDDEN", {
                message: "Your ResearchBridge account is suspended. Contact the CSE Office.",
              });
            }

            if (existing.status === "invited") {
              await db
                .update(users)
                .set({
                  status: "active",
                  emailVerified: true,
                  iubId: existing.iubId ?? extractIubStudentId(existing.email),
                  updatedAt: new Date(),
                })
                .where(eq(users.id, existing.id));
            }
          },
        },
      },
    },
  });
}

type BetterAuthInstance = ReturnType<typeof createBetterAuthInstance>;

const globalForAuth = globalThis as typeof globalThis & {
  __rbAuth?: BetterAuthInstance;
};

export function getAuth(): BetterAuthInstance {
  if (!globalForAuth.__rbAuth) {
    globalForAuth.__rbAuth = createBetterAuthInstance();
  }
  return globalForAuth.__rbAuth;
}

export function isAuthConfigured(): boolean {
  const env = getEnv();
  return env.hasDatabaseUrl && env.hasGoogleOAuth;
}
