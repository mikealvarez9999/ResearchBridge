"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpenCheck,
  Building2,
  GraduationCap,
  LogOut,
  Mail,
  RotateCcw,
} from "lucide-react";
import { DemoMailInspector } from "@/components/demo/DemoMailInspector";
import { AppButton } from "@/components/ui/AppButton";
import { AppModal } from "@/components/ui/AppModal";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { notifyToast } from "@/components/ui/ToastRegion";
import { useDemoStore } from "@/lib/data/use-demo-store";
import type { UserRole } from "@/lib/types/domain";
import { cn } from "@/lib/utils";

export interface DemoToolbarProps {
  currentRole: UserRole;
  isAdminSandbox?: boolean;
  isDrawerOpen?: boolean;
  onDrawerOpenChange?: (open: boolean) => void;
  variant?: "inline" | "modal";
}

const ROLE_OPTIONS: Array<{
  role: UserRole;
  label: string;
  persona: string;
  route: string;
  icon: typeof GraduationCap;
}> = [
  {
    role: "student",
    label: "Student",
    persona: "DEMO STUDENT (2111471)",
    route: "/student",
    icon: GraduationCap,
  },
  {
    role: "faculty",
    label: "Faculty",
    persona: "DEMO PROFESSOR-1",
    route: "/faculty",
    icon: BookOpenCheck,
  },
  {
    role: "staff",
    label: "Staff",
    persona: "DEMO STAFF (CSE Office)",
    route: "/staff",
    icon: Building2,
  },
];

/**
 * Isolated Demo Mode Controls:
 * - On md+ desktop/tablet, renders a single compact inline toolbar with 1-click role switch,
 *   Mail Inspector, and Reset separated by 16px (`gap-4`) to prevent accidental slips.
 * - On <md mobile, hides the inline strip to keep primary content above the fold; users tap
 *   the single top-bar "Demo Controls" button to open the modal.
 */
export function DemoToolbar({
  currentRole,
  isAdminSandbox = false,
  isDrawerOpen = false,
  onDrawerOpenChange,
  variant = "modal",
}: DemoToolbarProps) {
  const router = useRouter();
  const { snapshot, repository } = useDemoStore();
  const [mailOpen, setMailOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const unreadDemoMailCount = snapshot.demoEmails.filter((m) => !m.isRead).length;

  async function handleRoleSwitch(role: UserRole, route: string, label: string) {
    if (isAdminSandbox) {
      await fetch("/api/admin/demo-sandbox", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "switch", role }),
      });
    } else {
      await repository.switchDemoRole(role);
      void fetch("/api/demo/switch-role", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ role }),
      }).catch(() => undefined);
    }
    onDrawerOpenChange?.(false);
    notifyToast(`Switched to ${label} demo view`, {
      description: `Now inspecting ResearchBridge as ${label}.`,
      variant: "accent",
    });
    router.push(route);
    if (isAdminSandbox) {
      router.refresh();
    }
  }

  async function handleResetDemo() {
    if (isAdminSandbox) {
      await fetch("/api/admin/demo-sandbox", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
    } else {
      await repository.resetDemoData();
      void fetch("/api/demo/reset", { method: "POST" }).catch(() => undefined);
    }
    onDrawerOpenChange?.(false);
    notifyToast("Demo data restored", {
      description:
        "All demo postings, availability toggles, reminders, and demo mail have been reset.",
      variant: "success",
    });
    if (isAdminSandbox) {
      router.refresh();
    }
  }

  async function handleExitSandbox() {
    await fetch("/api/admin/demo-sandbox", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "exit" }),
    });
    onDrawerOpenChange?.(false);
    notifyToast("Exited Demo Sandbox", {
      description: "Returned to your live Pilot session.",
      variant: "success",
    });
    router.push("/auth/redirect");
    router.refresh();
  }

  return (
    <>
      {variant === "inline" ? (
        <aside
          aria-label="Demo Mode toolbar"
          className="mb-5 hidden md:flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-card)] px-3.5 py-2"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-[var(--radius-pill)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--status-warning-fg)]">
              Demo Mode
            </span>
            <div
              role="group"
              aria-label="Switch demo role"
              className="inline-flex flex-wrap items-center gap-1"
            >
              {ROLE_OPTIONS.map((item) => {
                const Icon = item.icon;
                const active = currentRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleRoleSwitch(item.role, item.route, item.label)}
                    className={cn(
                      "inline-flex min-h-[34px] items-center gap-1.5 rounded-[var(--radius-control)] border px-2.5 text-xs font-medium transition-colors duration-150",
                      active
                        ? "border-[var(--border-strong)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]"
                        : "border-[var(--border-default)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    )}
                  >
                    <Icon className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 16px+ (`gap-4`) destructive separation before Reset */}
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setMailOpen(true)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-card-hover)]"
            >
              <Mail className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Mail Inspector</span>
              <span className="font-mono-id tabular-nums rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-xs font-semibold text-[var(--accent-soft-fg)]">
                {snapshot.demoEmails.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--status-danger-border)] bg-[var(--surface-card)] px-3 text-xs font-medium text-[var(--status-danger-fg)] transition-colors hover:bg-[var(--status-danger-bg)]"
            >
              <RotateCcw className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Reset</span>
            </button>

            {isAdminSandbox ? (
              <button
                type="button"
                onClick={handleExitSandbox}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-card-hover)]"
              >
                <LogOut className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Exit Sandbox</span>
              </button>
            ) : null}
          </div>
        </aside>
      ) : null}

      <AppModal
        isOpen={isDrawerOpen}
        onOpenChange={(open) => onDrawerOpenChange?.(open)}
        title="Demo Mode controls"
        subtitle="Switch between IUB CSE roles, inspect intercepted demo emails, or restore seed data."
        size="md"
      >
        <div className="space-y-5">
          <div className="space-y-2.5">
            <p className="text-sm font-semibold text-[var(--ink-primary)]">
              Switch active persona
            </p>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {ROLE_OPTIONS.map((item) => {
                const Icon = item.icon;
                const active = currentRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleRoleSwitch(item.role, item.route, item.label)}
                    className={cn(
                      "flex min-h-[44px] flex-col items-start gap-1 rounded-[var(--radius-control)] border p-3 text-left transition-colors duration-150",
                      active
                        ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                        : "border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                    )}
                  >
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                      <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      {item.label}
                    </span>
                    <span className="text-xs text-[var(--ink-secondary)]">
                      {item.persona}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-default)] pt-4">
            <AppButton
              variant="outline"
              onPress={() => {
                onDrawerOpenChange?.(false);
                setMailOpen(true);
              }}
              leftIcon={<Mail className="size-4" strokeWidth={1.75} />}
            >
              Demo Mail Inspector ({snapshot.demoEmails.length}
              {unreadDemoMailCount > 0 ? `, ${unreadDemoMailCount} unread` : ""})
            </AppButton>

            <AppButton
              variant="outline"
              onPress={() => setResetOpen(true)}
              leftIcon={<RotateCcw className="size-4" strokeWidth={1.75} />}
              className="border-[var(--status-danger-border)] text-[var(--status-danger-fg)]"
            >
              Reset demo data
            </AppButton>

            {isAdminSandbox ? (
              <AppButton
                variant="primary"
                onPress={handleExitSandbox}
                leftIcon={<LogOut className="size-4" strokeWidth={1.75} />}
              >
                Exit Sandbox
              </AppButton>
            ) : null}
          </div>
        </div>
      </AppModal>

      <DemoMailInspector
        isOpen={mailOpen}
        onOpenChange={setMailOpen}
        emails={snapshot.demoEmails}
        onSelectEmail={(emailId) => {
          void repository.markDemoEmailRead(emailId);
        }}
      />

      <ConfirmActionDialog
        isOpen={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset demo session data?"
        consequence="This restores all IUB CSE seed postings, faculty availability settings, staff follow-ups, and demo emails for your browser session."
        confirmLabel="Reset demo data"
        intent="warning"
        onConfirm={handleResetDemo}
      />
    </>
  );
}
