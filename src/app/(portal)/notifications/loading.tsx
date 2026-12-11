import {
  DashboardSpotlightSkeleton,
  PostingListSkeleton,
} from "@/components/ui/Skeletons";

export default function NotificationsLoading() {
  return (
    <div className="space-y-6">
      <DashboardSpotlightSkeleton />
      <PostingListSkeleton count={3} />
    </div>
  );
}
