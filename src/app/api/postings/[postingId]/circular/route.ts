import { NextResponse, type NextRequest } from "next/server";
import { AuthGuardError, requireSession } from "@/lib/auth/guards";
import { getRepository } from "@/lib/data";
import { getCircularDownloadResponse } from "@/lib/storage/circulars";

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

  if (!posting || !posting.circularPdf) {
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

  const inline = request.nextUrl.searchParams.get("inline") === "1";
  return getCircularDownloadResponse({ posting, inline });
}
