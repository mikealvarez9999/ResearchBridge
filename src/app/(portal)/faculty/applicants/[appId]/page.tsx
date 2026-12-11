import { Suspense } from "react";
import { FacultyApplicantDetailClient } from "@/components/faculty/FacultyApplicantDetailClient";
import { PostingListSkeleton } from "@/components/ui/Skeletons";

export default async function FacultyApplicantDetailPage({
  params,
}: {
  params: Promise<{ appId: string }>;
}) {
  const { appId } = await params;
  return (
    <Suspense fallback={<PostingListSkeleton count={2} />}>
      <FacultyApplicantDetailClient appId={appId} />
    </Suspense>
  );
}
