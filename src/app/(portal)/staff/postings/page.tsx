import { Suspense } from "react";
import { StaffPostingsClient } from "@/components/staff/StaffPostingsClient";
import {
  DashboardSpotlightSkeleton,
  PostingListSkeleton,
} from "@/components/ui/Skeletons";

export default function StaffPostingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <DashboardSpotlightSkeleton />
          <PostingListSkeleton count={3} />
        </div>
      }
    >
      <StaffPostingsClient />
    </Suspense>
  );
}
