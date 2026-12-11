import { Suspense } from "react";
import { FacultyApplicantsClient } from "@/components/faculty/FacultyApplicantsClient";
import { PostingListSkeleton } from "@/components/ui/Skeletons";

export default function FacultyApplicantsPage() {
  return (
    <Suspense fallback={<PostingListSkeleton count={4} />}>
      <FacultyApplicantsClient />
    </Suspense>
  );
}
