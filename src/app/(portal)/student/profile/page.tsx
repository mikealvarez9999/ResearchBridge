import { Suspense } from "react";
import { StudentProfileClient } from "@/components/student/StudentProfileClient";
import { DetailPageSkeleton } from "@/components/ui/Skeletons";

export default function StudentProfilePage() {
  return (
    <Suspense fallback={<DetailPageSkeleton />}>
      <StudentProfileClient />
    </Suspense>
  );
}
