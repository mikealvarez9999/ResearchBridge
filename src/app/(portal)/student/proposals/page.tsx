import { Suspense } from "react";
import { StudentProposalsClient } from "@/components/student/StudentProposalsClient";
import { PostingListSkeleton } from "@/components/ui/Skeletons";

export default function StudentProposalsPage() {
  return (
    <Suspense fallback={<PostingListSkeleton count={2} />}>
      <StudentProposalsClient />
    </Suspense>
  );
}
