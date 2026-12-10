import { describe, expect, it } from "vitest";
import {
  createSampleCircularPdfFile,
  extractCircularFromPdfDemo,
} from "@/lib/ai/demo-extractor";

describe("demo-extractor (abortable deterministic PDF circular extraction)", () => {
  it("extracts normalized fields, confidence badges, source quotes, and unmatched terms from a valid PDF", async () => {
    const sampleFile = createSampleCircularPdfFile();
    const progressUpdates: number[] = [];

    const outcome = await extractCircularFromPdfDemo({
      file: sampleFile,
      stepDelayMs: 5,
      onProgress: ({ percent }) => progressUpdates.push(percent),
    });

    expect(outcome.normalized.draftPatch.title).toBeTruthy();
    expect(outcome.normalized.draftPatch.requiredSkillIds.length).toBeGreaterThan(0);
    expect(outcome.normalized.fieldMeta.title.confidence).toBe("high");
    expect(outcome.normalized.fieldMeta.title.sourceQuote).toBeTruthy();
    expect(outcome.normalized.fieldMeta.minCgpa.confidence).toBe("not_found");
    expect(outcome.normalized.unmatchedItems.requiredSkills.length).toBeGreaterThan(0);
    expect(outcome.circularFile.name).toBe(sampleFile.name);
    expect(progressUpdates.length).toBeGreaterThanOrEqual(2);
    expect(progressUpdates[progressUpdates.length - 1]).toBe(100);
  });

  it("aborts promptly via AbortSignal before completion", async () => {
    const sampleFile = createSampleCircularPdfFile();
    const controller = new AbortController();

    const promise = extractCircularFromPdfDemo({
      file: sampleFile,
      signal: controller.signal,
      stepDelayMs: 60,
    });

    setTimeout(() => controller.abort(), 15);

    await expect(promise).rejects.toMatchObject({ name: "AbortError" });
  });

  it("rejects non-PDF files and corrupted headers before running extraction", async () => {
    const fakePdf = new File(["<html>Not a PDF</html>"], "broken.pdf", {
      type: "application/pdf",
    });
    await expect(
      extractCircularFromPdfDemo({ file: fakePdf, stepDelayMs: 1 })
    ).rejects.toThrow(/valid pdf/i);

    const imageFile = new File(["%PDF-1.4"], "photo.png", {
      type: "image/png",
    });
    await expect(
      extractCircularFromPdfDemo({ file: imageFile, stepDelayMs: 1 })
    ).rejects.toThrow(/\.pdf/i);
  });
});
