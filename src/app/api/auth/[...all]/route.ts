import { toNextJsHandler } from "better-auth/next-js";
import { NextResponse, type NextRequest } from "next/server";
import { getAuth, isAuthConfigured } from "@/lib/auth/auth";

async function handleAuthRequest(
  request: NextRequest,
  method: "GET" | "POST"
) {
  if (!isAuthConfigured()) {
    return NextResponse.json(
      {
        error: "OAUTH_NOT_CONFIGURED",
        message:
          "Google OAuth and PostgreSQL are not configured in this local demo environment. Use Demo Quick-Login instead.",
      },
      { status: 503 }
    );
  }

  const handlers = toNextJsHandler(getAuth());
  return handlers[method](request);
}

export async function GET(request: NextRequest) {
  return handleAuthRequest(request, "GET");
}

export async function POST(request: NextRequest) {
  return handleAuthRequest(request, "POST");
}
