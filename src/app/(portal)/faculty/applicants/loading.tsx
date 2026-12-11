import { PostingListSkeleton } from "@/components/ui/Skeletons";

export default function FacultyApplicantsLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="h-8 w-44 rounded-md bg-[var(--surface-subtle)]" />
        <div className="h-4 w-96 max-w-full rounded-md bg-[var(--surface-subtle)]" />
      </div>
      <div className="h-10 w-80 max-w-full rounded-md bg-[var(--surface-subtle)]" />
      <PostingListSkeleton count={4} />
    </div>
  );
}
