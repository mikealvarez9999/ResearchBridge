import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { StaffPostForFacultyClient } from "@/components/staff/StaffPostForFacultyClient";
import { StaffApplicantsClient } from "@/components/staff/StaffApplicantsClient";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => "/staff/post-for-faculty",
}));

describe("Staff Portal Components", () => {
  it("renders StaffPostForFacultyClient without PdfCircularImportPanel and includes pre-invited faculty", () => {
    render(<StaffPostForFacultyClient />);

    expect(screen.queryByText(/Import from PDF circular/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Upload a PDF circular/i)
    ).not.toBeInTheDocument();

    expect(screen.getByText(/Proxy intake details/i)).toBeInTheDocument();
    expect(
      screen.getAllByText(/Faculty member/i).length
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Intake channel/i)).toBeInTheDocument();
    expect(screen.getByText(/Reference note/i)).toBeInTheDocument();
  });

  it("renders StaffApplicantsClient as read-only waiting-age list with Mark faculty updated and NO Accept or Decline controls", () => {
    render(<StaffApplicantsClient />);

    expect(screen.getByText(/Waiting-age overview/i)).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: /Mark faculty updated/i }).length
    ).toBeGreaterThanOrEqual(1);

    expect(
      screen.queryByRole("button", { name: /^Accept$/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Decline$/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Accept via Exceptional/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Shortlist/i })
    ).not.toBeInTheDocument();
  });
});
