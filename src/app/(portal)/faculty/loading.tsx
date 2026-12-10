import {
  DashboardSpotlightSkeleton,
  PostingListSkeleton,
} from "@/components/ui/Skeletons";

export default function FacultyDashboardLoading() {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_340px]">
      <div className="space-y-6">
        <DashboardSpotlightSkeleton />
        <PostingListSkeleton count={2} />
      </div>
      <div className="space-y-6">
        <DashboardSpotlightSkeleton />
        <DashboardSpotlightSkeleton />
      </div>
    </div>
  );
}
