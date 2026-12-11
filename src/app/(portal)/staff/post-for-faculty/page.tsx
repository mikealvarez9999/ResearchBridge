import { Suspense } from "react";
import { StaffPostForFacultyClient } from "@/components/staff/StaffPostForFacultyClient";
import {
  DashboardSpotlightSkeleton,
  PostingListSkeleton,
} from "@/components/ui/Skeletons";

export default function StaffPostForFacultyPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <DashboardSpotlightSkeleton />
          <PostingListSkeleton count={2} />
        </div>
      }
    >
      <StaffPostForFacultyClient />
    </Suspense>
  );
}
