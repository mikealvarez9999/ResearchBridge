import { PostingListSkeleton } from "@/components/ui/Skeletons";

export default function StudentBrowseLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="h-8 w-72 rounded-md bg-[var(--surface-subtle)]" />
        <div className="h-4 w-96 max-w-full rounded-md bg-[var(--surface-subtle)]" />
      </div>
      <PostingListSkeleton count={4} />
    </div>
  );
}
