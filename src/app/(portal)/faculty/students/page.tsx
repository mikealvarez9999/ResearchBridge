import { Suspense } from "react";
import { FacultyStudentsClient } from "@/components/faculty/FacultyStudentsClient";
import {
  DashboardSpotlightSkeleton,
  PostingListSkeleton,
} from "@/components/ui/Skeletons";

export default function FacultyStudentsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <DashboardSpotlightSkeleton />
          <PostingListSkeleton count={3} />
        </div>
      }
    >
      <FacultyStudentsClient />
    </Suspense>
  );
}
