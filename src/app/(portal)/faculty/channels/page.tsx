import { Suspense } from "react";
import { ChannelListClient } from "@/components/channels/ChannelListClient";
import {
  DashboardSpotlightSkeleton,
  PostingListSkeleton,
} from "@/components/ui/Skeletons";

export default function FacultyChannelsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <DashboardSpotlightSkeleton />
          <PostingListSkeleton count={3} />
        </div>
      }
    >
      <ChannelListClient role="faculty" />
    </Suspense>
  );
}
