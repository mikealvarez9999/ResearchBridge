import { Suspense } from "react";
import { StudentApplicationsClient } from "@/components/student/StudentApplicationsClient";
import { PostingListSkeleton } from "@/components/ui/Skeletons";

export default function StudentApplicationsPage() {
  return (
    <Suspense fallback={<PostingListSkeleton count={3} />}>
      <StudentApplicationsClient />
    </Suspense>
  );
}
