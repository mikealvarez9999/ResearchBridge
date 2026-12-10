import { Suspense } from "react";
import { ProjectDetailsClient } from "@/components/student/ProjectDetailsClient";
import { DetailPageSkeleton } from "@/components/ui/Skeletons";

export default async function StudentProjectDetailsPage({
  params,
}: {
  params: Promise<{ postingId: string }>;
}) {
  const { postingId } = await params;

  return (
    <Suspense fallback={<DetailPageSkeleton />}>
      <ProjectDetailsClient postingId={postingId} />
    </Suspense>
  );
}
