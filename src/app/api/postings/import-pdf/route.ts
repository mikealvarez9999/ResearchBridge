import { NextResponse, type NextRequest } from "next/server";
import { extractCircularFromPdfDemo } from "@/lib/ai/demo-extractor";
import { extractCircularWithGemini, isRateLimitError } from "@/lib/ai/extract-circular";
import { AuthGuardError, requireRole } from "@/lib/auth/guards";
import { getRepository } from "@/lib/data";
import { getEnv } from "@/lib/env";
import { mapUserError } from "@/lib/errors/user-messages";
import { hasPdfMagicBytes, uploadCircularPdf } from "@/lib/storage/circulars";
import {
  MAX_CIRCULAR_PDF_BYTES,
  validateCircularPdfFile,
} from "@/lib/validators/posting";

export async function POST(request: NextRequest) {
  let session;
  try {
    session = await requireRole(["faculty"]);
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json(
        { message: err.message, code: err.code },
        { status: err.statusCode }
      );
    }
    const mapped = mapUserError(err);
    return NextResponse.json({ message: mapped.action }, { status: 403 });
  }

  const formData = await request.formData().catch(() => null);
  const rawFile = formData?.get("file");

  const isFileLike =
    typeof rawFile === "object" &&
    rawFile !== null &&
    typeof (rawFile as File).arrayBuffer === "function" &&
    typeof (rawFile as File).name === "string";

  if (!isFileLike) {
    return NextResponse.json(
      {
        message:
          "Attach a PDF circular file before importing, or fill in the posting form manually.",
      },
      { status: 400 }
    );
  }

  const file = rawFile as File;

  if (file.size > MAX_CIRCULAR_PDF_BYTES) {
    return NextResponse.json(
      {
        message:
          "This PDF file exceeds the 10 MB limit. Compress the circular or enter details manually below.",
      },
      { status: 413 }
    );
  }

  const buffer = new Uint8Array(await file.arrayBuffer());
  const validation = validateCircularPdfFile(
    { name: file.name, type: file.type, size: buffer.byteLength || file.size },
    buffer.slice(0, 8)
  );
  if (!validation.ok || !hasPdfMagicBytes(buffer)) {
    return NextResponse.json(
      {
        message: validation.ok
          ? "This file could not be read as a valid PDF document."
          : validation.message,
      },
      { status: 400 }
    );
  }

  const circularFile = await uploadCircularPdf({
    bytes: buffer,
    filename: file.name,
    isDemo: session.isDemo,
    demoSessionId: session.demoSessionId,
  });

  const repo = await getRepository(session.demoSessionId ?? undefined);
  const [skills, courses] = await Promise.all([
    repo.listSkills(),
    repo.listCourses(),
  ]);

  const env = getEnv();
  const hasGeminiKey =
    env.hasGeminiApiKey || Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim());

  // In local Demo Mode without a Gemini API key, fall back cleanly to deterministic extraction
  // so faculty reviewers can still test the end-to-end upload + storage + review studio flow.
  if (!hasGeminiKey && session.isDemo) {
    const demoResult = await extractCircularFromPdfDemo({
      file,
      skills,
      courses,
      stepDelayMs: 0,
    });
    return NextResponse.json({
      draft: demoResult.normalized.draftPatch,
      fieldMeta: demoResult.normalized.fieldMeta,
      unmatchedItems: demoResult.normalized.unmatchedItems,
      normalized: demoResult.normalized,
      circularFile,
      source: "demo-fallback",
    });
  }

  if (!hasGeminiKey && !session.isDemo) {
    return NextResponse.json(
      {
        message:
          "AI circular field extraction is not enabled yet. Your PDF circular was attached; please enter the posting fields manually below.",
        canContinueManually: true,
        circularFile,
      },
      { status: 503 }
    );
  }

  try {
    const normalized = await extractCircularWithGemini({
      pdfBytes: buffer,
      filename: file.name,
      skills,
      courses,
      abortSignal: request.signal,
    });

    return NextResponse.json({
      draft: normalized.draftPatch,
      fieldMeta: normalized.fieldMeta,
      unmatchedItems: normalized.unmatchedItems,
      normalized,
      circularFile,
      source: "gemini-2.5-flash",
    });
  } catch (err) {
    if (isRateLimitError(err)) {
      const mapped = mapUserError({ status: 429 });
      return NextResponse.json(
        {
          message:
            mapped.action ||
            "The AI circular reader is temporarily busy. You can fill in the posting fields manually below, or try again in a moment.",
          canContinueManually: true,
          circularFile,
        },
        { status: 429 }
      );
    }

    const mapped = mapUserError(err);
    return NextResponse.json(
      {
        message: mapped.action,
        canContinueManually: true,
        circularFile,
      },
      { status: 502 }
    );
  }
}
