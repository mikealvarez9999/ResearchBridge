import { NextResponse, type NextRequest } from "next/server";
import { AuthGuardError, requireSession } from "@/lib/auth/guards";
import { getRepository } from "@/lib/data";
import {
  getCircularDownloadResponse,
  getCircularDownloadResponseByPath,
} from "@/lib/storage/circulars";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ postingId: string }> }
) {
  let session;
  try {
    session = await requireSession();
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json(
        { message: err.message, code: err.code },
        { status: err.statusCode }
      );
    }
    return NextResponse.json(
      { message: "Sign in to view or download this circular PDF." },
      { status: 401 }
    );
  }

  const { postingId } = await context.params;
  const repo = await getRepository(session.demoSessionId ?? undefined);
  const posting = await repo.getPostingById(postingId);
  const inline = request.nextUrl.searchParams.get("inline") === "1";

  if (!posting || !posting.circularPdf) {
    const requestedPath = request.nextUrl.searchParams.get("path");
    const requestedName =
      request.nextUrl.searchParams.get("name")?.trim() || "project-circular.pdf";
    const expectedDemoPrefix =
      session.isDemo && session.demoSessionId
        ? `demo/${session.demoSessionId}/`
        : null;

    if (
      expectedDemoPrefix &&
      requestedPath &&
      requestedPath.startsWith(expectedDemoPrefix) &&
      !requestedPath.includes("..")
    ) {
      return getCircularDownloadResponseByPath({
        path: requestedPath,
        name: requestedName,
        inline,
      });
    }

    return NextResponse.json(
      { message: "Circular PDF not found for this posting." },
      { status: 404 }
    );
  }

  if (
    posting.status === "draft" &&
    session.user.role === "student"
  ) {
    return NextResponse.json(
      { message: "This draft circular is not published yet." },
      { status: 403 }
    );
  }

  return getCircularDownloadResponse({ posting, inline });
}
