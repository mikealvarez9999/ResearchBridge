import { Suspense } from "react";
import { StaffDashboardClient } from "@/components/dashboards/StaffDashboardClient";
import {
  DashboardSpotlightSkeleton,
  PostingListSkeleton,
} from "@/components/ui/Skeletons";

export default function StaffDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <DashboardSpotlightSkeleton />
          <PostingListSkeleton count={2} />
        </div>
      }
    >
      <StaffDashboardClient />
    </Suspense>
  );
}
