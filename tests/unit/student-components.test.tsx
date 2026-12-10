import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { FilterableList } from "@/components/patterns/FilterableList";
import { PostingCard } from "@/components/patterns/PostingCard";
import { evaluateEligibility } from "@/lib/eligibility/evaluate";
import type { Posting } from "@/lib/types/domain";

const SAMPLE_POSTING: Posting = {
  id: "post-test-1",
  facultyId: "user-faculty-farhana",
  facultyName: "Dr. Farhana Hossain",
  facultyDesignation: "Associate Professor",
  title: "Bangla Medical OCR Pipeline",
  type: "thesis",
  stage: "implementation",
  description: "Build an OCR pipeline for clinical prescriptions.",
  responsibilities: ["Train OCR models", "Evaluate accuracy"],
  openings: 2,
  filledCount: 0,
  hoursPerWeek: 10,
  duration: "2 semesters",
  fundingType: "unpaid_credit",
  authorshipPlan: "Co-authorship for contributors",
  requiredCourses: ["CSE 317"],
  minCgpa: 3.4,
  requiredSkillIds: ["skill-python", "skill-pytorch"],
  preferredSkillIds: ["skill-cv"],
  applyBy: "2026-12-28",
  status: "open",
  circularPdf: {
    path: "/circulars/test.pdf",
    name: "bangla-ocr-circular.pdf",
    sizeBytes: 245000,
    uploadedAt: "2026-12-01",
  },
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
};

describe("PostingCard & FilterableList", () => {
  it("renders posting details, eligibility badge, circular indicator, and bookmark toggle", () => {
    const eligibility = evaluateEligibility(
      {
        cgpa: 3.74,
        hoursPerWeek: 12,
        completedCourses: ["CSE 317"],
        skillIds: ["skill-python"],
      },
      SAMPLE_POSTING,
      {
        "skill-python": "Python",
        "skill-pytorch": "PyTorch",
        "skill-cv": "Computer Vision",
      }
    );

    const onToggleSave = vi.fn();

    render(
      <PostingCard
        posting={SAMPLE_POSTING}
        eligibility={eligibility}
        isSaved={false}
        onToggleSave={onToggleSave}
      />
    );

    expect(screen.getByText("Bangla Medical OCR Pipeline")).toBeInTheDocument();
    expect(screen.getByText("Dr. Farhana Hossain")).toBeInTheDocument();
    expect(screen.getByText("Partial match")).toBeInTheDocument();
    expect(screen.getByText("Circular PDF")).toBeInTheDocument();
    expect(screen.getByText("Missing: PyTorch")).toBeInTheDocument();

    const saveBtn = screen.getByRole("button", {
      name: /Save Bangla Medical OCR Pipeline/i,
    });
    expect(saveBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(saveBtn);
    expect(onToggleSave).toHaveBeenCalledWith(SAMPLE_POSTING);
  });

  it("renders FilterableList empty state and triggers reset action", () => {
    const onReset = vi.fn();

    render(
      <FilterableList
        searchQuery="nonexistent"
        onSearchChange={vi.fn()}
        totalCount={0}
        currentPage={1}
        totalPages={1}
        onPageChange={vi.fn()}
        onResetFilters={onReset}
      >
        <div />
      </FilterableList>
    );

    expect(screen.getByText("No matching postings found")).toBeInTheDocument();
    const resetBtn = screen.getByRole("button", { name: "Reset filters" });
    fireEvent.click(resetBtn);
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
