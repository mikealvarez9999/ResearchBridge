import { Suspense } from "react";
import { NotificationsCenterClient } from "@/components/notifications/NotificationsCenterClient";
import {
  DashboardSpotlightSkeleton,
  PostingListSkeleton,
} from "@/components/ui/Skeletons";

export default function NotificationsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <DashboardSpotlightSkeleton />
          <PostingListSkeleton count={3} />
        </div>
      }
    >
      <NotificationsCenterClient />
    </Suspense>
  );
}
