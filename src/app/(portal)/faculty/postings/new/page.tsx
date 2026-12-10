import { Suspense } from "react";
import { FacultyNewPostingClient } from "@/components/faculty/FacultyNewPostingClient";
import { DetailPageSkeleton } from "@/components/ui/Skeletons";

export default function FacultyNewPostingPage() {
  return (
    <Suspense fallback={<DetailPageSkeleton />}>
      <FacultyNewPostingClient />
    </Suspense>
  );
}
