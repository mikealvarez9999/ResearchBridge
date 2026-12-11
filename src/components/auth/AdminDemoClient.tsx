"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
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
  step: "verify" | "select";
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
    title: "DEMO STUDENT",
    description:
      "Inspect student browsing, eligibility matches, proposal wizard, and channel messaging in an isolated sandbox.",
    icon: GraduationCap,
  },
  {
    role: "faculty",
    title: "DEMO PROFESSOR-1",
    description:
      "Inspect faculty availability, applicant review, Exceptional Enrolment, and ongoing student intake.",
    icon: BookOpenCheck,
  },
  {
    role: "staff",
    title: "DEMO STAFF",
    description:
      "Inspect CSE Office proxy posting and overdue applicant follow-up workflows.",
    icon: Building2,
  },
];

export function AdminDemoClient({
  step,
  isGlobalDemoMode,
  isAuthorizedByEmail,
  hasSecretGate,
  activeSandboxRole,
  signedInEmail,
}: AdminDemoClientProps) {
  const router = useRouter();
  const [secret, setSecret] = useState("");
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  async function handleVerifyPassphrase(event: React.FormEvent) {
    event.preventDefault();
    setVerifyError(null);
    if (!secret.trim()) {
      setVerifyError("Enter the administrator passphrase.");
      return;
    }
    setBusyAction("verify");
    try {
      const res = await fetch("/api/admin/demo-sandbox", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          secret: secret.trim(),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        message?: string;
        redirectTo?: string;
      } | null;
      if (!res.ok) {
        setVerifyError(data?.message ?? "Invalid administrator passphrase.");
        return;
      }
      notifyToast("Passphrase verified", {
        description: "Choose which demo account to open.",
        variant: "success",
      });
      router.push(data?.redirectTo ?? "/admin/demo/select");
      router.refresh();
    } catch {
      setVerifyError("Could not verify passphrase. Please try again.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleEnterRole(role: UserRole) {
    setBusyAction(role);
    try {
      const res = await fetch("/api/admin/demo-sandbox", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "enter",
          role,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        message?: string;
        redirectTo?: string;
      } | null;
      if (!res.ok) {
        throw new Error(data?.message ?? "Access denied.");
      }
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
      setBusyAction(null);
    }
  }

  async function handleExitSandbox() {
    setBusyAction("exit");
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
      setBusyAction(null);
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

  if (step === "verify") {
    if (!hasSecretGate && !isAuthorizedByEmail) {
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
      <section className="rb-card mx-auto max-w-lg space-y-6 p-6 sm:p-8">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-soft-fg)]">
            <KeyRound className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            Step 1 of 2 · Passphrase verification
          </span>
          <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold text-[var(--ink-primary)]">
            Verify administrator passphrase
          </h1>
          <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
            Enter your <code className="font-mono-id text-xs">DEMO_ADMIN_SECRET</code> passphrase to unlock the isolated Demo Sandbox account selector.
          </p>
        </div>

        <form onSubmit={handleVerifyPassphrase} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="demo-admin-secret"
              className="block text-sm font-medium text-[var(--ink-primary)]"
            >
              Administrator passphrase
            </label>
            <input
              id="demo-admin-secret"
              type="password"
              autoFocus
              value={secret}
              onChange={(e) => {
                setSecret(e.target.value);
                if (verifyError) setVerifyError(null);
              }}
              placeholder="Enter DEMO_ADMIN_SECRET"
              aria-invalid={Boolean(verifyError)}
              aria-describedby={verifyError ? "demo-admin-secret-error" : undefined}
              className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-sm text-[var(--ink-primary)]"
            />
            {verifyError ? (
              <p
                id="demo-admin-secret-error"
                role="alert"
                className="text-xs text-[var(--status-danger-fg)]"
              >
                {verifyError}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Link
              href="/signin"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:underline"
            >
              Back to Sign in
            </Link>
            <AppButton
              type="submit"
              variant="primary"
              isLoading={busyAction === "verify"}
              loadingLabel="Verifying..."
              rightIcon={<ArrowRight className="size-4" strokeWidth={1.75} />}
            >
              Verify &amp; continue
            </AppButton>
          </div>
        </form>
      </section>
    );
  }

  return (
    <section className="rb-card mx-auto max-w-2xl space-y-6 p-6 sm:p-8">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-soft-fg)]">
            <ShieldCheck className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            Step 2 of 2 · Select demo account
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/faculty"
              className="inline-flex min-h-[36px] items-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
            >
              Manage faculty profiles
            </Link>
            {activeSandboxRole ? (
              <AppButton
                variant="outline"
                size="sm"
                isLoading={busyAction === "exit"}
                onPress={handleExitSandbox}
                leftIcon={<LogOut className="size-3.5" strokeWidth={1.75} />}
              >
                Exit Demo Sandbox
              </AppButton>
            ) : null}
          </div>
        </div>
        <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold text-[var(--ink-primary)]">
          Choose a Demo Sandbox account
        </h1>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          Data created here stays strictly inside an isolated demo session and never affects real pilot accounts or your own registered profile.
        </p>
      </div>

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
                isLoading={busyAction === item.role}
                isDisabled={busyAction !== null}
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
