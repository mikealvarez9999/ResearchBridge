import { Suspense } from "react";
import { FacultyProposalsClient } from "@/components/faculty/FacultyProposalsClient";
import { PostingListSkeleton } from "@/components/ui/Skeletons";

export default function FacultyProposalsPage() {
  return (
    <Suspense fallback={<PostingListSkeleton count={3} />}>
      <FacultyProposalsClient />
    </Suspense>
  );
}
