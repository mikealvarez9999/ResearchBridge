import { Suspense } from "react";
import { StudentBrowseClient } from "@/components/student/StudentBrowseClient";
import { PostingListSkeleton } from "@/components/ui/Skeletons";

export default function StudentBrowsePage() {
  return (
    <Suspense fallback={<PostingListSkeleton count={4} />}>
      <StudentBrowseClient />
    </Suspense>
  );
}
