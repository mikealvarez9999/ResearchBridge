import { Suspense } from "react";
import { ChannelThreadClient } from "@/components/channels/ChannelThreadClient";
import { ChannelThreadSkeleton } from "@/components/ui/Skeletons";

export default async function ChannelThreadPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;

  return (
    <Suspense fallback={<ChannelThreadSkeleton />}>
      <ChannelThreadClient projectId={projectId} />
    </Suspense>
  );
}
