import { Suspense } from "react";
import { StudentDashboardClient } from "@/components/dashboards/StudentDashboardClient";
import {
  DashboardSpotlightSkeleton,
  PostingListSkeleton,
} from "@/components/ui/Skeletons";

export default function StudentDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <DashboardSpotlightSkeleton />
          <PostingListSkeleton count={3} />
        </div>
      }
    >
      <StudentDashboardClient />
    </Suspense>
  );
}
