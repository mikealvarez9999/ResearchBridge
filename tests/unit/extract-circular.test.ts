// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockGenerateObject = vi.hoisted(() => vi.fn());
const mockRequireRole = vi.hoisted(() => vi.fn());
const mockRequireSession = vi.hoisted(() => vi.fn());

vi.mock("ai", () => ({
  generateObject: mockGenerateObject,
}));

vi.mock("@ai-sdk/google", () => ({
  google: vi.fn((modelId: string) => ({ modelId })),
}));

vi.mock("@/lib/auth/guards", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/guards")>();
  return {
    ...actual,
    requireRole: mockRequireRole,
    requireSession: mockRequireSession,
  };
});

import { AuthGuardError } from "@/lib/auth/guards";
import { extractCircularWithGemini } from "@/lib/ai/extract-circular";
import {
  buildCircularStoragePath,
  hasPdfMagicBytes,
} from "@/lib/storage/circulars";
import { POST as importPdfRoute } from "@/app/api/postings/import-pdf/route";
import { GET as downloadCircularRoute } from "@/app/api/postings/[postingId]/circular/route";

function makeValidPdfFile(name = "cv-ra-circular.pdf", byteLength?: number): File {
  const header = new TextEncoder().encode("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n");
  if (byteLength !== undefined && byteLength > header.length) {
    const oversized = new Uint8Array(byteLength);
    oversized.set(header, 0);
    return new File([oversized], name, { type: "application/pdf" });
  }
  return new File([header], name, { type: "application/pdf" });
}

describe("Task 4.3: Supabase Storage circulars & Gemini 2.5 Flash PDF import API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGenerateObject.mockReset();
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-gemini-key";
    const facultySession = {
      user: {
        id: "user-faculty-farhana",
        email: "farhana.hossain@iub.edu.bd",
        name: "Dr. Farhana Hossain",
        role: "faculty",
        status: "active",
        department: "CSE",
        isDemo: true,
        canProxyPost: false,
        canReviewDeptApps: false,
      },
      isDemo: true,
      demoSessionId: "demo-session-pdf-test",
    };
    mockRequireRole.mockResolvedValue(facultySession);
    mockRequireSession.mockResolvedValue(facultySession);
  });

  it("validates %PDF- magic bytes and scopes demo circular storage paths", () => {
    expect(hasPdfMagicBytes(new TextEncoder().encode("%PDF-1.7\n..."))).toBe(true);
    expect(hasPdfMagicBytes(new TextEncoder().encode("MZ\x90\x00notapdf"))).toBe(false);

    const demoPath = buildCircularStoragePath({
      filename: "Spring 2027 Circular!.pdf",
      isDemo: true,
      demoSessionId: "sess-abc",
      postingKey: "post-1",
    });
    expect(demoPath).toMatch(/^demo\/sess-abc\/post-1\/.+spring-2027-circular\.pdf$/i);

    const pilotPath = buildCircularStoragePath({
      filename: "Lab Circular.pdf",
      isDemo: false,
      demoSessionId: null,
      postingKey: "post-99",
    });
    expect(pilotPath).toMatch(/^pilot\/post-99\/.+lab-circular\.pdf$/i);
  });

  it("rejects Staff and Student callers with HTTP 403", async () => {
    mockRequireRole.mockRejectedValueOnce(
      new AuthGuardError("FORBIDDEN", "Faculty role required", 403)
    );

    const formData = new FormData();
    formData.append("file", makeValidPdfFile());
    const req = new NextRequest("http://localhost:3000/api/postings/import-pdf", {
      method: "POST",
      body: formData,
    });

    const res = await importPdfRoute(req);
    expect(res.status).toBe(403);
  });

  it("rejects files lacking %PDF- magic bytes with 400 and >10 MB files with 413", async () => {
    const fakePdf = new File([new TextEncoder().encode("<html>not a pdf</html>")], "fake.pdf", {
      type: "application/pdf",
    });
    const badForm = new FormData();
    badForm.append("file", fakePdf);
    const badRes = await importPdfRoute(
      new NextRequest("http://localhost:3000/api/postings/import-pdf", {
        method: "POST",
        body: badForm,
      })
    );
    expect(badRes.status).toBe(400);

    const hugeFile = makeValidPdfFile("huge.pdf", 11 * 1024 * 1024);
    const hugeForm = new FormData();
    hugeForm.append("file", hugeFile);
    const hugeRes = await importPdfRoute(
      new NextRequest("http://localhost:3000/api/postings/import-pdf", {
        method: "POST",
        body: hugeForm,
      })
    );
    expect(hugeRes.status).toBe(413);
  });

  it("extracts structured circular fields via gemini-2.5-flash and stores the circular PDF", async () => {
    mockGenerateObject.mockResolvedValueOnce({
      object: {
        title: { value: "Bangla Medical QA Assistant", confidence: "high", sourceQuote: "Bangla Medical QA" },
        description: { value: "Develop a retrieval-grounded Bangla clinical QA pipeline.", confidence: "high", sourceQuote: "Develop a retrieval-grounded pipeline" },
        type: { value: "research_assistant", confidence: "high", sourceQuote: "Research Assistant" },
        stage: { value: "just_starting", confidence: "medium", sourceQuote: "Starting Spring 2027" },
        responsibilities: { value: ["Curate clinical QA pairs", "Benchmark PyTorch models"], confidence: "high", sourceQuote: "Tasks: curate pairs" },
        requiredSkills: { value: ["Python", "PyTorch"], confidence: "high", sourceQuote: "Python and PyTorch" },
        preferredSkills: { value: ["GitHub"], confidence: "medium", sourceQuote: "GitHub preferred" },
        requiredCourses: { value: ["CSE 417", "CSE 425"], confidence: "high", sourceQuote: "CSE 417, CSE 425" },
        minCgpa: { value: 3.4, confidence: "high", sourceQuote: "Min CGPA 3.40" },
        hoursPerWeek: { value: 10, confidence: "high", sourceQuote: "10 hours/week" },
        openings: { value: 2, confidence: "high", sourceQuote: "2 openings" },
        duration: { value: "2 semesters", confidence: "high", sourceQuote: "2 semesters" },
        applyBy: { value: "2027-02-15", confidence: "high", sourceQuote: "Deadline 2027-02-15" },
        fundingType: { value: "paid", confidence: "high", sourceQuote: "Monthly stipend" },
        authorshipPlan: { value: "Co-authorship on IEEE venue", confidence: "medium", sourceQuote: "Co-authorship" },
      },
    });

    const formData = new FormData();
    formData.append("file", makeValidPdfFile("medical-qa.pdf"));
    const res = await importPdfRoute(
      new NextRequest("http://localhost:3000/api/postings/import-pdf", {
        method: "POST",
        body: formData,
      })
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      draft: { title: string; requiredSkillIds: string[]; requiredCourses: string[] };
      fieldMeta: Record<string, { confidence: string }>;
      circularFile: { path: string; name: string };
    };
    expect(body.draft.title).toBe("Bangla Medical QA Assistant");
    expect(body.draft.requiredSkillIds).toEqual(
      expect.arrayContaining(["skill-python", "skill-pytorch"])
    );
    expect(body.draft.requiredCourses).toEqual(["CSE 417", "CSE 425"]);
    expect(body.fieldMeta.title?.confidence).toBe("high");
    expect(body.circularFile.path).toContain("demo/demo-session-pdf-test/");
    expect(body.circularFile.name).toBe("medical-qa.pdf");

    // Verify generated circular can also be downloaded via GET endpoint for a seeded posting
    const dlRes = await downloadCircularRoute(
      new NextRequest("http://localhost:3000/api/postings/post-retinal-screening/circular"),
      { params: Promise.resolve({ postingId: "post-retinal-screening" }) }
    );
    expect(dlRes.status).toBe(200);
    expect(dlRes.headers.get("content-type")).toContain("application/pdf");
  });

  it("returns polite 429 fallback when Gemini rate-limits while still preserving uploaded circular metadata", async () => {
    const rateErr = Object.assign(new Error("Resource exhausted: 429 Too Many Requests"), {
      statusCode: 429,
    });
    mockGenerateObject.mockRejectedValueOnce(rateErr);

    const formData = new FormData();
    formData.append("file", makeValidPdfFile("rate-limited.pdf"));
    const res = await importPdfRoute(
      new NextRequest("http://localhost:3000/api/postings/import-pdf", {
        method: "POST",
        body: formData,
      })
    );

    expect(res.status).toBe(429);
    const body = (await res.json()) as {
      message: string;
      canContinueManually: boolean;
      circularFile: { path: string; name: string };
    };
    expect(body.canContinueManually).toBe(true);
    expect(body.message).toMatch(/manually/i);
    expect(body.circularFile.name).toBe("rate-limited.pdf");
  });

  it("invokes generateObject with mediaType application/pdf when calling extractCircularWithGemini", async () => {
    mockGenerateObject.mockResolvedValueOnce({
      object: {
        title: { value: "AI Lab Circular", confidence: "high", sourceQuote: "AI Lab" },
        description: { value: "Lab project", confidence: "high", sourceQuote: "Lab project" },
        type: { value: "thesis", confidence: "high", sourceQuote: "Thesis" },
        stage: { value: "just_starting", confidence: "low", sourceQuote: null },
        responsibilities: { value: ["Run benchmarks"], confidence: "medium", sourceQuote: "Run benchmarks" },
        requiredSkills: { value: ["Python"], confidence: "high", sourceQuote: "Python" },
        preferredSkills: { value: [], confidence: "not_found", sourceQuote: null },
        requiredCourses: { value: ["CSE 425"], confidence: "high", sourceQuote: "CSE 425" },
        minCgpa: { value: null, confidence: "not_found", sourceQuote: null },
        hoursPerWeek: { value: 8, confidence: "medium", sourceQuote: "8 hrs" },
        openings: { value: 1, confidence: "high", sourceQuote: "1 seat" },
        duration: { value: "1 semester", confidence: "medium", sourceQuote: "1 semester" },
        applyBy: { value: "2027-01-30", confidence: "high", sourceQuote: "2027-01-30" },
        fundingType: { value: "unpaid_credit", confidence: "medium", sourceQuote: "Thesis credit" },
        authorshipPlan: { value: "Co-author on publication", confidence: "medium", sourceQuote: "Co-author" },
      },
    });

    const bytes = new TextEncoder().encode("%PDF-1.4\n%%EOF\n");
    const result = await extractCircularWithGemini({
      pdfBytes: bytes,
      filename: "ai-lab.pdf",
    });

    expect(mockGenerateObject).toHaveBeenCalledTimes(1);
    const callArg = mockGenerateObject.mock.calls[0]![0] as {
      messages: Array<{ content: Array<{ type: string; mediaType?: string }> }>;
    };
    expect(callArg.messages[0]!.content[0]!.type).toBe("file");
    expect(callArg.messages[0]!.content[0]!.mediaType).toBe("application/pdf");
    expect(result.draftPatch.title).toBe("AI Lab Circular");
  });
});
