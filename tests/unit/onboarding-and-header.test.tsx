import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PublicNavHeader } from "@/components/landing/PublicNavHeader";
import type { SessionUser } from "@/lib/types/domain";

vi.mock("next/navigation", () => ({
  usePathname: () => "/onboarding",
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({
    theme: "light",
    setTheme: vi.fn(),
  }),
}));

vi.mock("@/lib/auth/client", () => ({
  signOutUser: vi.fn(async () => ({})),
}));

const studentOnboardingUser: SessionUser = {
  id: "user-student-2111471",
  email: "2111471@iub.edu.bd",
  name: "Tahsin Ahmed",
  role: "student",
  status: "onboarding",
  department: "CSE",
  iubId: "2111471",
  isDemo: false,
  canProxyPost: false,
  canReviewDeptApps: false,
};

describe("PublicNavHeader session state", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows Sign in link when unauthenticated", () => {
    render(<PublicNavHeader showAnchorLinks={false} sessionUser={null} />);
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /sign out/i })).not.toBeInTheDocument();
  });

  it("shows student name and Sign out button instead of Sign in when authenticated", () => {
    render(
      <PublicNavHeader showAnchorLinks={false} sessionUser={studentOnboardingUser} />
    );
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    expect(screen.getByText("Tahsin Ahmed")).toBeInTheDocument();
    expect(screen.queryByText("2111471")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /sign out/i })).toBeInTheDocument();
  });

  it("shows Open portal link when authenticated user is active", () => {
    render(
      <PublicNavHeader
        showAnchorLinks={false}
        sessionUser={{ ...studentOnboardingUser, status: "active" }}
      />
    );
    expect(screen.getByRole("link", { name: "Open portal" })).toHaveAttribute(
      "href",
      "/auth/redirect"
    );
    expect(screen.getByRole("button", { name: /sign out/i })).toBeInTheDocument();
  });
});
