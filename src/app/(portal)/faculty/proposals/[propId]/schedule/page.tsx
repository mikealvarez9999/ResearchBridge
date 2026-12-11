import { Suspense } from "react";
import { FacultyProposalScheduleClient } from "@/components/faculty/FacultyProposalScheduleClient";
import { PostingListSkeleton } from "@/components/ui/Skeletons";

export default async function FacultyProposalSchedulePage({
  params,
}: {
  params: Promise<{ propId: string }>;
}) {
  const { propId } = await params;
  return (
    <Suspense fallback={<PostingListSkeleton count={2} />}>
      <FacultyProposalScheduleClient propId={propId} />
    </Suspense>
  );
}
