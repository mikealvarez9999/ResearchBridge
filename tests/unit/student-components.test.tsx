import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { FilterableList } from "@/components/patterns/FilterableList";
import { PostingCard } from "@/components/patterns/PostingCard";
import { ApplyProjectClient } from "@/components/student/ApplyProjectClient";
import { StudentApplicationsClient } from "@/components/student/StudentApplicationsClient";
import { StudentBrowseClient } from "@/components/student/StudentBrowseClient";
import { StudentProposalsClient } from "@/components/student/StudentProposalsClient";
import { createDemoStoreRepository } from "@/lib/data/demo-store";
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

describe("ApplyProjectClient", () => {
  beforeEach(async () => {
    await createDemoStoreRepository().resetDemoData();
  });

  it("renders on-blur validation errors, invalid http:// URL error, and Exceptional Enrolment notice", () => {
    render(<ApplyProjectClient postingId="post-campus-air-iot" />);

    expect(
      screen.getByText("Exceptional Enrolment notice")
    ).toBeInTheDocument();

    const motivationInput = screen.getByLabelText(
      /Why are you interested in this project\?/i
    );
    fireEvent.change(motivationInput, { target: { value: "Too short" } });
    fireEvent.blur(motivationInput);
    expect(
      screen.getByText(/Write at least 20 characters explaining your interest/i)
    ).toBeInTheDocument();

    const experienceInput = screen.getByLabelText(
      /Relevant coursework, labs, or technical experience/i
    );
    fireEvent.change(experienceInput, { target: { value: "Short" } });
    fireEvent.blur(experienceInput);
    expect(
      screen.getByText(
        /Write at least 15 characters describing relevant coursework/i
      )
    ).toBeInTheDocument();

    const portfolioInput = screen.getByLabelText(
      /Portfolio, GitHub, or CV link/i
    );
    fireEvent.change(portfolioInput, {
      target: { value: "http://example.com/cv" },
    });
    fireEvent.blur(portfolioInput);
    expect(
      screen.getByText(/Use a secure link that starts with https:\/\//i)
    ).toBeInTheDocument();
  });

  it("submits a valid application and displays the confirmation view with StatusTimeline", async () => {
    render(<ApplyProjectClient postingId="post-bangla-factcheck" />);

    fireEvent.change(
      screen.getByLabelText(/Why are you interested in this project\?/i),
      {
        target: {
          value:
            "I want to build retrieval-grounded Bangla claim verification pipelines.",
        },
      }
    );
    fireEvent.change(
      screen.getByLabelText(
        /Relevant coursework, labs, or technical experience/i
      ),
      {
        target: {
          value: "Implemented BM25 and dense retrieval in CSE 425.",
        },
      }
    );
    fireEvent.change(
      screen.getByLabelText(/Portfolio, GitHub, or CV link/i),
      { target: { value: "https://github.com/tahsin-iub/bangla-rag" } }
    );
    fireEvent.click(
      screen.getByLabelText(/I confirm that my attached IUB academic record/i)
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Submit application/i })
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Application submitted" })
      ).toBeInTheDocument();
    });
    expect(screen.getByText("What happens next")).toBeInTheDocument();
    expect(
      screen.getByRole("list", { name: "Application progress timeline" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /View my applications/i })
    ).toHaveAttribute("href", "/student/applications");
  });
});

describe("StudentApplicationsClient", () => {
  beforeEach(async () => {
    await createDemoStoreRepository().resetDemoData();
  });

  it("supports tab filtering, See message modal, and Withdraw confirmation dialog", async () => {
    const repo = createDemoStoreRepository();
    await repo.submitApplication({
      postingId: "post-campus-air-iot",
      studentId: "user-student-tahsin",
      motivation:
        "Interested in embedded sensor telemetry and rooftop calibration.",
      relevantExperience: "Built MQTT sensor dashboards in CSE 309.",
      hoursPerWeek: 10,
    });

    render(<StudentApplicationsClient />);

    // Both seeded accepted app and newly submitted pending app are visible under All
    expect(
      screen.getAllByText(
        "Lightweight Diabetic Retinopathy Screening for Rural Clinics"
      ).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(
        "Solar-Powered Air Quality Sensor Mesh for Bashundhara Campus"
      ).length
    ).toBeGreaterThan(0);

    // Filter to Active tab
    const activeTab = screen.getByRole("tab", { name: /Active/i });
    fireEvent.click(activeTab);
    expect(activeTab).toHaveAttribute("aria-selected", "true");
    expect(
      screen.queryByText(
        "Lightweight Diabetic Retinopathy Screening for Rural Clinics"
      )
    ).not.toBeInTheDocument();

    // Open Withdraw ConfirmActionDialog
    const withdrawButtons = screen.getAllByRole("button", {
      name: /^Withdraw$/i,
    });
    fireEvent.click(withdrawButtons[0]!);
    expect(
      screen.getByText("Withdraw this application?")
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Keep application" })
    );

    // Switch to Accepted tab and open See message modal
    const acceptedTab = screen.getByRole("tab", { name: /Accepted/i });
    fireEvent.click(acceptedTab);
    const seeMessageButtons = screen.getAllByRole("button", {
      name: /See message/i,
    });
    fireEvent.click(seeMessageButtons[0]!);
    expect(
      screen.getByText(/Message from DEMO PROFESSOR-1/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Strong PyTorch background and clear clinical framing/i
      )
    ).toBeInTheDocument();
  });
});

describe("StudentProposalsClient & StudentBrowseClient UX regressions", () => {
  beforeEach(async () => {
    await createDemoStoreRepository().resetDemoData();
  });

  it("does not render the Propose an idea empty-state card inside empty filter tabs", () => {
    render(<StudentProposalsClient />);

    // Header still exposes one "Propose an idea" link; empty filter tabs must not duplicate it as an empty-state card.
    for (const tabLabel of [/Meetings/i, /Accepted/i, /Declined/i]) {
      const tab = screen.getByRole("tab", { name: tabLabel });
      fireEvent.click(tab);
      expect(tab).toHaveAttribute("aria-selected", "true");
      expect(
        screen.queryByText(/No idea proposals yet/i)
      ).not.toBeInTheDocument();
      expect(
        screen.getAllByRole("link", { name: /Propose an idea/i })
      ).toHaveLength(1);
    }
  });

  it("omits funding metadata and funding filters from PostingCard and StudentBrowseClient", () => {
    render(<StudentBrowseClient />);

    expect(screen.queryByText(/Funding/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Paid stipend/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Course credit \/ unpaid/i)
    ).not.toBeInTheDocument();
  });
});
