import { Suspense } from "react";
import { ApplyProjectClient } from "@/components/student/ApplyProjectClient";
import { DetailPageSkeleton } from "@/components/ui/Skeletons";

export default async function StudentApplyProjectPage({
  params,
}: {
  params: Promise<{ postingId: string }>;
}) {
  const { postingId } = await params;

  return (
    <Suspense fallback={<DetailPageSkeleton />}>
      <ApplyProjectClient postingId={postingId} />
    </Suspense>
  );
}
