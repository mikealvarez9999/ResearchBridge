import { Suspense } from "react";
import { FacultyEditPostingClient } from "@/components/faculty/FacultyEditPostingClient";
import { DetailPageSkeleton } from "@/components/ui/Skeletons";

export default async function FacultyEditPostingPage({
  params,
}: {
  params: Promise<{ postingId: string }>;
}) {
  const { postingId } = await params;

  return (
    <Suspense fallback={<DetailPageSkeleton />}>
      <FacultyEditPostingClient postingId={postingId} />
    </Suspense>
  );
}
