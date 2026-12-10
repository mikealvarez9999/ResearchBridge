import { Suspense } from "react";
import { ProposeIdeaClient } from "@/components/student/ProposeIdeaClient";
import { DetailPageSkeleton } from "@/components/ui/Skeletons";

export default function ProposeIdeaPage() {
  return (
    <Suspense fallback={<DetailPageSkeleton />}>
      <ProposeIdeaClient />
    </Suspense>
  );
}
