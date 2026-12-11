import {
  DashboardSpotlightSkeleton,
  PostingListSkeleton,
} from "@/components/ui/Skeletons";

export default function StaffPostForFacultyLoading() {
  return (
    <div className="space-y-6">
      <DashboardSpotlightSkeleton />
      <PostingListSkeleton count={2} />
    </div>
  );
}
