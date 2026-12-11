"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpenCheck,
  Building2,
  GraduationCap,
  KeyRound,
  LogOut,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { AppButton } from "@/components/ui/AppButton";
import { notifyToast } from "@/components/ui/ToastRegion";
import type { UserRole } from "@/lib/types/domain";

export interface AdminDemoClientProps {
  isGlobalDemoMode: boolean;
  isAuthorizedByEmail: boolean;
  hasSecretGate: boolean;
  activeSandboxRole: UserRole | null;
  signedInEmail: string | null;
}

const DEMO_ACCOUNTS: Array<{
  role: UserRole;
  title: string;
  description: string;
  icon: typeof GraduationCap;
}> = [
  {
    role: "student",
    title: "Enter DEMO STUDENT",
    description:
      "Inspect student browsing, eligibility matches, proposal wizard, and channel messaging in an isolated sandbox.",
    icon: GraduationCap,
  },
  {
    role: "faculty",
    title: "Enter DEMO PROFESSOR-1",
    description:
      "Inspect faculty availability, applicant review, Exceptional Enrolment, and ongoing student intake.",
    icon: BookOpenCheck,
  },
  {
    role: "staff",
    title: "Enter DEMO STAFF",
    description:
      "Inspect CSE Office proxy posting and overdue applicant follow-up workflows.",
    icon: Building2,
  },
];

export function AdminDemoClient({
  isGlobalDemoMode,
  isAuthorizedByEmail,
  hasSecretGate,
  activeSandboxRole,
  signedInEmail,
}: AdminDemoClientProps) {
  const router = useRouter();
  const [secret, setSecret] = useState("");
  const [busyRole, setBusyRole] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(
    isAuthorizedByEmail || activeSandboxRole !== null
  );

  async function handleEnterRole(role: UserRole) {
    setBusyRole(role);
    try {
      const res = await fetch("/api/admin/demo-sandbox", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "enter",
          role,
          secret: secret.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        message?: string;
        redirectTo?: string;
      } | null;
      if (!res.ok) {
        throw new Error(data?.message ?? "Access denied.");
      }
      setUnlocked(true);
      notifyToast("Entered isolated Demo Sandbox", {
        description: `Viewing ResearchBridge as ${role.toUpperCase()} demo persona.`,
        variant: "accent",
      });
      router.push(data?.redirectTo ?? `/${role}`);
      router.refresh();
    } catch (err) {
      notifyToast("Could not enter Demo Sandbox", {
        description:
          err instanceof Error
            ? err.message
            : "Verify your administrator access.",
        variant: "danger",
      });
    } finally {
      setBusyRole(null);
    }
  }

  async function handleExitSandbox() {
    setBusyRole("exit");
    try {
      await fetch("/api/admin/demo-sandbox", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "exit" }),
      });
      notifyToast("Exited Demo Sandbox", {
        description: "Returned to your live Pilot session.",
        variant: "success",
      });
      router.push("/auth/redirect");
      router.refresh();
    } finally {
      setBusyRole(null);
    }
  }

  if (isGlobalDemoMode) {
    return (
      <section className="rb-card mx-auto max-w-xl space-y-4 p-6 sm:p-8">
        <h1 className="font-heading text-xl font-semibold text-[var(--ink-primary)]">
          Global Demo Mode is active
        </h1>
        <p className="text-sm text-[var(--ink-secondary)]">
          This deployment is already running with global Demo Mode enabled. Choose any persona on the Sign in page.
        </p>
        <Link
          href="/signin"
          className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] bg-[var(--accent-primary)] px-4 text-sm font-medium text-[var(--accent-primary-fg)]"
        >
          Go to Sign in
        </Link>
      </section>
    );
  }

  if (!unlocked && !hasSecretGate) {
    return (
      <section className="rb-card mx-auto max-w-xl space-y-4 p-6 sm:p-8">
        <div className="flex items-center gap-2 text-[var(--status-danger-fg)]">
          <ShieldAlert className="size-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <h1 className="font-heading text-xl font-semibold text-[var(--ink-primary)]">
            Administrator access required
          </h1>
        </div>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          Demo Student and Demo Professor accounts are disabled for pilot testing users. Sign in with an authorized email listed in{" "}
          <code className="font-mono-id text-xs">ADMIN_EMAILS</code> or configure{" "}
          <code className="font-mono-id text-xs">DEMO_ADMIN_SECRET</code> in your deployment environment.
        </p>
        {signedInEmail ? (
          <p className="font-mono-id text-xs text-[var(--ink-muted)]">
            Currently signed in as: {signedInEmail}
          </p>
        ) : null}
        <Link
          href="/signin"
          className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
        >
          Return to Sign in
        </Link>
      </section>
    );
  }

  return (
    <section className="rb-card mx-auto max-w-2xl space-y-6 p-6 sm:p-8">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-soft-fg)]">
            <ShieldCheck className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            Admin-only isolated Demo Sandbox
          </span>
          {activeSandboxRole ? (
            <AppButton
              variant="outline"
              size="sm"
              isLoading={busyRole === "exit"}
              onPress={handleExitSandbox}
              leftIcon={<LogOut className="size-3.5" strokeWidth={1.75} />}
            >
              Exit Demo Sandbox
            </AppButton>
          ) : null}
        </div>
        <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold text-[var(--ink-primary)]">
          Demo Student &amp; Demo Professor Sandbox
        </h1>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          Data created here stays strictly inside an isolated demo session and never affects real pilot accounts or your own registered profile.
        </p>
      </div>

      {!isAuthorizedByEmail && hasSecretGate && activeSandboxRole === null ? (
        <div className="space-y-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4">
          <label
            htmlFor="demo-admin-secret"
            className="flex items-center gap-2 text-sm font-medium text-[var(--ink-primary)]"
          >
            <KeyRound className="size-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
            Admin Demo Passphrase
          </label>
          <input
            id="demo-admin-secret"
            type="password"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            placeholder="Enter DEMO_ADMIN_SECRET"
            className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)]"
          />
          <p className="text-xs text-[var(--ink-muted)]">
            Verified server-side against DEMO_ADMIN_SECRET before selecting a demo persona below.
          </p>
        </div>
      ) : null}

      <div className="grid gap-3">
        {DEMO_ACCOUNTS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.role}
              className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] p-4"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <Icon className="size-4 text-[var(--accent-primary)]" strokeWidth={1.75} aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                    {item.title}
                  </h2>
                </div>
                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {item.description}
                </p>
              </div>
              <AppButton
                variant="primary"
                size="sm"
                isLoading={busyRole === item.role}
                isDisabled={busyRole !== null}
                onPress={() => handleEnterRole(item.role)}
              >
                Open
              </AppButton>
            </div>
          );
        })}
      </div>
    </section>
  );
}
