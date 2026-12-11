import {
  DashboardSpotlightSkeleton,
  PostingListSkeleton,
} from "@/components/ui/Skeletons";

export default function FacultyChannelsLoading() {
  return (
    <div className="space-y-6">
      <DashboardSpotlightSkeleton />
      <PostingListSkeleton count={3} />
    </div>
  );
}
