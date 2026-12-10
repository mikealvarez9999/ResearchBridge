import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { FacultyEditPostingClient } from "@/components/faculty/FacultyEditPostingClient";
import { FacultyPostingsClient } from "@/components/faculty/FacultyPostingsClient";
import { PdfCircularImportPanel } from "@/components/postings/PdfCircularImportPanel";
import { PostingEditorForm } from "@/components/postings/PostingEditorForm";
import { createDemoStoreRepository } from "@/lib/data/demo-store";
import {
  IUB_CSE_COURSES_CATALOG,
  IUB_CSE_SKILLS_CATALOG,
} from "@/lib/data/seed-fixtures";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => "/faculty/postings",
  useSearchParams: () => new URLSearchParams(),
}));

describe("PdfCircularImportPanel (HCI Section 9 G1-G11 + Nielsen H-3)", () => {
  it("renders nothing when mode is staff", () => {
    const { container } = render(
      <PdfCircularImportPanel mode="staff" onApplyDraft={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });

  it("displays G1 scope banner and rejects invalid non-PDF files politely", async () => {
    render(<PdfCircularImportPanel mode="faculty" onApplyDraft={vi.fn()} />);

    expect(
      screen.getByText(/AI-assisted draft, you must review/i)
    ).toBeInTheDocument();

    const fileInput = screen.getByLabelText(/Upload circular PDF/i);
    const badFile = new File(["plain text"], "notes.txt", {
      type: "text/plain",
    });

    fireEvent.change(fileInput, { target: { files: [badFile] } });

    await waitFor(() => {
      const alert = screen.getByRole("alert");
      expect(alert.textContent).toMatch(/\.pdf/i);
      expect(alert.textContent).not.toMatch(/\b(INVALID|ERROR|400|413)\b/);
    });
  });

  it("supports cancelable progress UI (Nielsen H-3), G2 confidence pills, G11 source-quote popover, G9 inline edits, and G8 discard", async () => {
    const onApplyDraft = vi.fn();

    // First verify Cancel aborts mid-flight
    const { unmount } = render(
      <PdfCircularImportPanel
        mode="faculty"
        stepDelayMs={120}
        onApplyDraft={onApplyDraft}
      />
    );

    const sampleTrigger = screen.getByRole("button", {
      name: /Load sample circular PDF/i,
    });
    fireEvent.click(sampleTrigger);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Cancel import/i })
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Cancel import/i }));
    await waitFor(() => {
      expect(
        screen.getAllByText(/Import cancelled/i).length
      ).toBeGreaterThan(0);
    });
    unmount();

    // Now complete extraction cleanly with short delay
    render(
      <PdfCircularImportPanel
        mode="faculty"
        stepDelayMs={5}
        onApplyDraft={onApplyDraft}
      />
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Load sample circular PDF/i })
    );

    await waitFor(() => {
      expect(screen.getByText(/Review extracted fields/i)).toBeInTheDocument();
    });

    // G2 confidence pills & Not found in circular prompt
    expect(screen.getAllByText(/High confidence/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Not found in circular/i).length).toBeGreaterThan(0);

    // G11 keyboard-accessible source-quote popover button
    const quoteButtons = screen.getAllByRole("button", {
      name: /Source quote for/i,
    });
    expect(quoteButtons.length).toBeGreaterThan(0);
    fireEvent.click(quoteButtons[0]!);
    await waitFor(() => {
      expect(screen.getByText(/Exact circular excerpt/i)).toBeInTheDocument();
    });
    fireEvent.click(quoteButtons[0]!, { hidden: true });

    // G9 inline editing inside Review Studio before applying
    const titleEdit = screen.getByLabelText(/Extracted project title/i);
    fireEvent.change(titleEdit, {
      target: { value: "Edited Edge Vision Screening Study" },
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: /Apply draft to posting form/i,
        hidden: true,
      })
    );
    expect(onApplyDraft).toHaveBeenCalledTimes(1);
    expect(onApplyDraft.mock.calls[0]![0].draftPatch.title).toBe(
      "Edited Edge Vision Screening Study"
    );

    // G8 one-click discard resets review studio
    fireEvent.click(screen.getAllByRole("button", { name: /Discard AI draft/i, hidden: true })[0]!);
    await waitFor(() => {
      expect(
        screen.queryByText(/Review extracted fields/i)
      ).not.toBeInTheDocument();
    });
  });
});

describe("PostingEditorForm (live preview, validation & PDF review gate)", () => {
  it("renders live PostingCard preview side by side, validates on blur, and gates Publish behind mandatory review when seeded from PDF", async () => {
    const onSubmit = vi.fn();

    render(
      <PostingEditorForm
        mode="faculty"
        facultyId="user-faculty-farhana"
        facultyName="Dr. Farhana Hossain"
        facultyDesignation="Associate Professor"
        skills={IUB_CSE_SKILLS_CATALOG}
        courses={IUB_CSE_COURSES_CATALOG}
        stepDelayMs={5}
        onSubmit={onSubmit}
      />
    );

    expect(
      screen.getByRole("region", { name: /Live student card preview/i })
    ).toBeInTheDocument();

    // Early on-blur validation on optional reference URL
    const urlInput = screen.getByLabelText(/Reference or lab link/i);
    fireEvent.change(urlInput, { target: { value: "http://insecure.example.com" } });
    fireEvent.blur(urlInput);
    expect(
      screen.getByText(/Use a secure link that starts with https:\/\//i)
    ).toBeInTheDocument();
    fireEvent.change(urlInput, { target: { value: "" } });
    fireEvent.blur(urlInput);

    // Seed form from sample PDF circular
    fireEvent.click(
      screen.getByRole("button", { name: /Load sample circular PDF/i })
    );
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Apply draft to posting form/i })
      ).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Apply draft to posting form/i })
    );

    // Publish is blocked until mandatory review checkbox is checked
    const publishBtn = screen.getByRole("button", {
      name: /^Publish posting$/i,
    });
    expect(publishBtn).toBeDisabled();

    // Live preview reflects extracted title
    expect(
      screen.getAllByText(/Edge Vision Screening for Community Health Clinics/i)
        .length
    ).toBeGreaterThan(0);

    // Check mandatory review checkbox -> Publish becomes enabled
    const reviewCheckbox = screen.getByRole("checkbox", {
      name: /I have reviewed the AI-extracted fields/i,
    });
    fireEvent.click(reviewCheckbox);
    const enabledPublishBtn = screen.getByRole("button", {
      name: /^Publish posting$/i,
    });
    expect(enabledPublishBtn).not.toBeDisabled();

    fireEvent.click(enabledPublishBtn);
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
    expect(onSubmit.mock.calls[0]![0].status).toBe("open");
    expect(onSubmit.mock.calls[0]![0].circularPdf?.name).toBeTruthy();
  });

  it("hides AI PDF import in staff mode and displays proxy intake fields", () => {
    render(
      <PostingEditorForm
        mode="staff"
        facultyOptions={[
          {
            id: "user-faculty-farhana",
            label: "Dr. Farhana Hossain",
            description: "Associate Professor",
          },
        ]}
        skills={IUB_CSE_SKILLS_CATALOG}
        courses={IUB_CSE_COURSES_CATALOG}
        onSubmit={vi.fn()}
      />
    );

    expect(
      screen.queryByText(/AI-assisted draft, you must review/i)
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Proxy intake details/i)).toBeInTheDocument();
  });
});

describe("FacultyPostingsClient (F2) & FacultyEditPostingClient (F3)", () => {
  beforeEach(async () => {
    await createDemoStoreRepository().resetDemoData();
  });

  it("shows only the active faculty member's postings, supports status tabs, and closes via ConfirmActionDialog", async () => {
    render(<FacultyPostingsClient />);

    // Dr. Farhana Hossain's postings are visible; Dr. Nusrat's is excluded
    expect(
      screen.getAllByText(/Lightweight Diabetic Retinopathy Screening/i).length
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText(/Bangla Screen-Reader Usability Benchmark/i)
    ).not.toBeInTheDocument();

    // Open Close posting confirmation dialog for Lightweight Diabetic Retinopathy Screening
    const closeRetinalButtons = screen.getAllByRole("button", {
      name: /Close Lightweight Diabetic Retinopathy Screening/i,
    });
    fireEvent.click(closeRetinalButtons[0]!);
    expect(screen.getByText(/Close this research posting\?/i)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /^Close posting$/i })
    );

    await waitFor(() => {
      expect(
        screen.getByRole("tab", { name: /Closed\s*1/i })
      ).toBeInTheDocument();
    });

    const closedTab = screen.getByRole("tab", { name: /Closed/i });
    fireEvent.click(closedTab);
    expect(closedTab).toHaveAttribute("aria-selected", "true");

    expect(
      screen.getAllByText(/Lightweight Diabetic Retinopathy Screening/i).length
    ).toBeGreaterThan(0);
  });

  it("shows a polite 404-style state when attempting to edit another faculty member's posting", () => {
    render(<FacultyEditPostingClient postingId="post-bangla-screenreader" />);

    expect(
      screen.getByText(/We could not find that posting/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Back to my postings/i })
    ).toHaveAttribute("href", "/faculty/postings");
  });
});
