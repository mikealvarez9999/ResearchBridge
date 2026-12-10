"use client";

import { Skeleton } from "@heroui/react";

/**
 * Geometry-matched shimmer skeletons matching ResearchBridge card, list,
 * detail, dashboard spotlight, and communication channel layouts (Nielsen H-1).
 */
export function DashboardSpotlightSkeleton() {
  return (
    <div
      role="status"
      className="rb-card p-5 space-y-4"
      aria-busy="true"
      aria-label="Loading dashboard spotlight"
    >
      <div className="flex items-center justify-between gap-4">
        <Skeleton animationType="shimmer" className="h-5 w-36 rounded-full" />
        <Skeleton animationType="shimmer" className="h-5 w-24 rounded-full" />
      </div>
      <Skeleton animationType="shimmer" className="h-7 w-3/4 rounded-md" />
      <Skeleton animationType="shimmer" className="h-4 w-full rounded-md" />
      <div className="flex items-center gap-3 pt-1">
        <Skeleton animationType="shimmer" className="h-10 w-36 rounded-[var(--radius-control)]" />
        <Skeleton animationType="shimmer" className="h-10 w-28 rounded-[var(--radius-control)]" />
      </div>
    </div>
  );
}

export function PostingCardSkeleton() {
  return (
    <div
      role="status"
      className="rb-card p-5 space-y-3"
      aria-busy="true"
      aria-label="Loading project posting"
    >
      <div className="flex items-center justify-between gap-3">
        <Skeleton animationType="shimmer" className="h-5 w-28 rounded-full" />
        <Skeleton animationType="shimmer" className="h-5 w-24 rounded-full" />
      </div>
      <Skeleton animationType="shimmer" className="h-6 w-4/5 rounded-md" />
      <Skeleton animationType="shimmer" className="h-4 w-full rounded-md" />
      <Skeleton animationType="shimmer" className="h-4 w-2/3 rounded-md" />
      <div className="flex flex-wrap gap-2 pt-1">
        <Skeleton animationType="shimmer" className="h-6 w-20 rounded-full" />
        <Skeleton animationType="shimmer" className="h-6 w-24 rounded-full" />
        <Skeleton animationType="shimmer" className="h-6 w-16 rounded-full" />
      </div>
      <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-3">
        <Skeleton animationType="shimmer" className="h-4 w-32 rounded-md" />
        <Skeleton animationType="shimmer" className="h-9 w-24 rounded-[var(--radius-control)]" />
      </div>
    </div>
  );
}

export function PostingListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div role="status" className="grid gap-4" aria-busy="true" aria-label="Loading project list">
      {Array.from({ length: count }).map((_, idx) => (
        <PostingCardSkeleton key={idx} />
      ))}
    </div>
  );
}

export function DetailPageSkeleton() {
  return (
    <div role="status" className="grid gap-6 lg:grid-cols-[1fr_320px]" aria-busy="true" aria-label="Loading project details">
      <div className="rb-card p-6 space-y-4">
        <Skeleton animationType="shimmer" className="h-6 w-32 rounded-full" />
        <Skeleton animationType="shimmer" className="h-8 w-5/6 rounded-md" />
        <Skeleton animationType="shimmer" className="h-4 w-full rounded-md" />
        <Skeleton animationType="shimmer" className="h-4 w-11/12 rounded-md" />
        <Skeleton animationType="shimmer" className="h-4 w-3/4 rounded-md" />
        <div className="grid grid-cols-2 gap-3 pt-3 sm:grid-cols-3">
          <Skeleton animationType="shimmer" className="h-16 rounded-[var(--radius-control)]" />
          <Skeleton animationType="shimmer" className="h-16 rounded-[var(--radius-control)]" />
          <Skeleton animationType="shimmer" className="h-16 rounded-[var(--radius-control)]" />
        </div>
      </div>
      <div className="rb-card p-5 space-y-3 h-fit">
        <Skeleton animationType="shimmer" className="h-5 w-36 rounded-md" />
        <Skeleton animationType="shimmer" className="h-20 w-full rounded-[var(--radius-control)]" />
        <Skeleton animationType="shimmer" className="h-11 w-full rounded-[var(--radius-control)]" />
      </div>
    </div>
  );
}

export function ChannelThreadSkeleton() {
  return (
    <div role="status" className="rb-card p-5 space-y-4" aria-busy="true" aria-label="Loading communication channel">
      <div className="flex items-center gap-3 border-b border-[var(--border-default)] pb-3">
        <Skeleton animationType="shimmer" className="size-10 rounded-full" />
        <div className="space-y-2">
          <Skeleton animationType="shimmer" className="h-4 w-48 rounded-md" />
          <Skeleton animationType="shimmer" className="h-3 w-32 rounded-md" />
        </div>
      </div>
      <div className="space-y-3">
        <Skeleton animationType="shimmer" className="h-16 w-4/5 rounded-[var(--radius-card)]" />
        <Skeleton animationType="shimmer" className="ml-auto h-14 w-3/4 rounded-[var(--radius-card)]" />
        <Skeleton animationType="shimmer" className="h-16 w-2/3 rounded-[var(--radius-card)]" />
      </div>
    </div>
  );
}
