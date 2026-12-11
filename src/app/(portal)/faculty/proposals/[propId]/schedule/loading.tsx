import { PostingListSkeleton } from "@/components/ui/Skeletons";

export default function FacultyProposalScheduleLoading() {
  return (
    <div className="space-y-6">
      <div className="h-5 w-36 rounded-md bg-[var(--surface-subtle)]" />
      <div className="h-28 w-full rounded-[var(--radius-card)] bg-[var(--surface-subtle)]" />
      <PostingListSkeleton count={2} />
    </div>
  );
}
