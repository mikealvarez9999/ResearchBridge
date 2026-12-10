import { Suspense } from "react";
import { FacultyDashboardClient } from "@/components/dashboards/FacultyDashboardClient";
import {
  DashboardSpotlightSkeleton,
  PostingListSkeleton,
} from "@/components/ui/Skeletons";

export default function FacultyDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <DashboardSpotlightSkeleton />
          <PostingListSkeleton count={2} />
        </div>
      }
    >
      <FacultyDashboardClient />
    </Suspense>
  );
}
