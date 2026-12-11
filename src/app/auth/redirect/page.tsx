import { redirect } from "next/navigation";
import { defaultSessionResolver } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function AuthRedirectPage() {
  const session = await defaultSessionResolver();

  if (!session) {
    redirect("/signin");
  }

  if (session.user.status === "pending_verification") {
    redirect("/pending-verification");
  }

  if (session.user.status === "onboarding") {
    redirect("/onboarding");
  }

  if (session.user.role === "faculty") {
    redirect("/faculty");
  }

  if (session.user.role === "staff") {
    redirect("/staff");
  }

  redirect("/student");
}
