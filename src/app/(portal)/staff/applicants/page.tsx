import { Suspense } from "react";
import { StaffApplicantsClient } from "@/components/staff/StaffApplicantsClient";
import {
  DashboardSpotlightSkeleton,
  PostingListSkeleton,
} from "@/components/ui/Skeletons";

export default function StaffApplicantsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <DashboardSpotlightSkeleton />
          <PostingListSkeleton count={3} />
        </div>
      }
    >
      <StaffApplicantsClient />
    </Suspense>
  );
}
