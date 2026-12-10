import { Suspense } from "react";
import { FacultyPostingsClient } from "@/components/faculty/FacultyPostingsClient";
import { PostingListSkeleton } from "@/components/ui/Skeletons";

export default function FacultyPostingsPage() {
  return (
    <Suspense fallback={<PostingListSkeleton count={3} />}>
      <FacultyPostingsClient />
    </Suspense>
  );
}
