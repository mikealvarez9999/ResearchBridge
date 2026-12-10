"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, SlidersHorizontal } from "lucide-react";
import { FilterableList } from "@/components/patterns/FilterableList";
import { PostingCard } from "@/components/patterns/PostingCard";
import { AppSelect } from "@/components/ui/AppSelect";
import { notifyToast } from "@/components/ui/ToastRegion";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { useDemoStore } from "@/lib/data/use-demo-store";
import { evaluateEligibility } from "@/lib/eligibility/evaluate";
import { mapUserError } from "@/lib/errors/user-messages";
import type {
  FundingType,
  Posting,
  PostingType,
} from "@/lib/types/domain";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 4;

type PostingTypeFilter = "all" | PostingType;
type EligibilityFilter = "all" | "eligible" | "partial" | "unmet";
type FundingFilter = "all" | FundingType;
type SortOption = "best_match" | "deadline_soon" | "newest";

const POSTING_TYPE_OPTIONS = [
  { id: "all", label: "All types" },
  { id: "thesis", label: "Thesis" },
  { id: "senior_project", label: "Senior Project" },
  { id: "research_assistant", label: "Research Assistant" },
  { id: "volunteer", label: "Volunteer Research" },
];

const ELIGIBILITY_OPTIONS = [
  { id: "all", label: "All eligibility tiers" },
  { id: "eligible", label: "Meets all criteria" },
  { id: "partial", label: "Partial match" },
  { id: "unmet", label: "Missing required" },
];

const FUNDING_OPTIONS = [
  { id: "all", label: "All funding" },
  { id: "unpaid_credit", label: "Course credit / unpaid" },
  { id: "paid", label: "Paid stipend" },
  { id: "volunteer", label: "Volunteer" },
];

const SORT_OPTIONS = [
  { id: "best_match", label: "Best eligibility match" },
  { id: "deadline_soon", label: "Deadline soon" },
  { id: "newest", label: "Newest" },
];

export function StudentBrowseClient() {
  const { snapshot, repository } = useDemoStore();
  const studentId = DEMO_ROLE_USER_IDS.student;
  const profile = snapshot.studentProfiles[studentId];

  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<PostingTypeFilter>("all");
  const [eligibilityFilter, setEligibilityFilter] =
    useState<EligibilityFilter>("all");
  const [fundingFilter, setFundingFilter] = useState<FundingFilter>("all");
  const [savedOnly, setSavedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("best_match");
  const [currentPage, setCurrentPage] = useState(1);

  const savedIds = useMemo(
    () => new Set(snapshot.savedPostingIdsByStudent[studentId] ?? []),
    [snapshot.savedPostingIdsByStudent, studentId]
  );

  const skillLabels = useMemo(
    () => Object.fromEntries(snapshot.skills.map((s) => [s.id, s.label])),
    [snapshot.skills]
  );

  const evaluatedOpenPostings = useMemo(() => {
    const studentInput = {
      cgpa: profile?.cgpa ?? 0,
      hoursPerWeek: profile?.hoursPerWeek ?? 0,
      completedCourses: profile?.completedCourses ?? [],
      skillIds: profile?.skillIds ?? [],
    };

    return snapshot.postings
      .filter((posting) => posting.status === "open")
      .map((posting) => ({
        posting,
        eligibility: evaluateEligibility(studentInput, posting, skillLabels),
      }));
  }, [profile, skillLabels, snapshot.postings]);

  const filteredAndSorted = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = evaluatedOpenPostings.filter(({ posting, eligibility }) => {
      if (typeFilter !== "all" && posting.type !== typeFilter) return false;
      if (eligibilityFilter !== "all" && eligibility.tier !== eligibilityFilter) {
        return false;
      }
      if (fundingFilter !== "all" && posting.fundingType !== fundingFilter) {
        return false;
      }
      if (savedOnly && !savedIds.has(posting.id)) return false;

      if (query) {
        const skillText = [
          ...posting.requiredSkillIds,
          ...posting.preferredSkillIds,
        ]
          .map((id) => skillLabels[id] ?? id)
          .join(" ")
          .toLowerCase();

        const searchable = [
          posting.title,
          posting.facultyName,
          posting.description,
          posting.requiredCourses.join(" "),
          skillText,
        ]
          .join(" ")
          .toLowerCase();

        if (!searchable.includes(query)) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "deadline_soon") {
        return a.posting.applyBy.localeCompare(b.posting.applyBy);
      }
      if (sortBy === "newest") {
        return b.posting.createdAt.localeCompare(a.posting.createdAt);
      }
      if (b.eligibility.score !== a.eligibility.score) {
        return b.eligibility.score - a.eligibility.score;
      }
      return a.posting.applyBy.localeCompare(b.posting.applyBy);
    });
  }, [
    eligibilityFilter,
    evaluatedOpenPostings,
    fundingFilter,
    savedIds,
    savedOnly,
    searchQuery,
    skillLabels,
    sortBy,
    typeFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredAndSorted.slice(start, start + PAGE_SIZE);
  }, [filteredAndSorted, safePage]);

  function resetFilters() {
    setSearchQuery("");
    setTypeFilter("all");
    setEligibilityFilter("all");
    setFundingFilter("all");
    setSavedOnly(false);
    setSortBy("best_match");
    setCurrentPage(1);
  }

  async function handleToggleSave(posting: Posting) {
    try {
      const nextSaved = await repository.toggleSavedPosting(studentId, posting.id);
      notifyToast(nextSaved ? "Saved posting" : "Removed from saved", {
        description: posting.title,
        variant: nextSaved ? "accent" : "default",
        undoLabel: "Undo",
        onUndo: () => {
          void repository.toggleSavedPosting(studentId, posting.id);
        },
      });
    } catch (error) {
      const mapped = mapUserError(error);
      notifyToast(mapped.title, {
        description: mapped.action,
        variant: "danger",
      });
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold leading-tight text-[var(--ink-primary)]">
            Browse open research projects
          </h1>
          <p className="max-w-[66ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
            Every open IUB CSE opportunity is scored transparently against your CGPA, completed courses, skills, and weekly availability.
          </p>
        </div>
        <Link
          href="/student/profile"
          className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
        >
          Update profile criteria
        </Link>
      </header>

      <FilterableList
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          setCurrentPage(1);
        }}
        searchLabel="Search postings, faculty, skills, or CSE courses"
        searchPlaceholder="e.g. Bangla NLP, Dr. Farhana, PyTorch, CSE 317..."
        sortOptions={SORT_OPTIONS}
        sortValue={sortBy}
        onSortChange={(val) => {
          setSortBy(val as SortOption);
          setCurrentPage(1);
        }}
        totalCount={filteredAndSorted.length}
        itemLabel="open postings"
        currentPage={safePage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
        onResetFilters={resetFilters}
        filterControls={
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end">
            <AppSelect
              label="Posting type"
              options={POSTING_TYPE_OPTIONS}
              value={typeFilter}
              onChange={(val) => {
                setTypeFilter(val as PostingTypeFilter);
                setCurrentPage(1);
              }}
            />
            <AppSelect
              label="Eligibility tier"
              options={ELIGIBILITY_OPTIONS}
              value={eligibilityFilter}
              onChange={(val) => {
                setEligibilityFilter(val as EligibilityFilter);
                setCurrentPage(1);
              }}
            />
            <AppSelect
              label="Funding"
              options={FUNDING_OPTIONS}
              value={fundingFilter}
              onChange={(val) => {
                setFundingFilter(val as FundingFilter);
                setCurrentPage(1);
              }}
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={savedOnly}
                onClick={() => {
                  setSavedOnly((prev) => !prev);
                  setCurrentPage(1);
                }}
                className={cn(
                  "inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-control)] border px-3.5 text-sm font-medium transition-colors",
                  savedOnly
                    ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                    : "border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                )}
              >
                <Bookmark className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Saved only</span>
              </button>

              {(searchQuery ||
                typeFilter !== "all" ||
                eligibilityFilter !== "all" ||
                fundingFilter !== "all" ||
                savedOnly) ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-subtle)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                >
                  <SlidersHorizontal className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Reset</span>
                </button>
              ) : null}
            </div>
          </div>
        }
      >
        {pagedItems.map(({ posting, eligibility }) => (
          <PostingCard
            key={posting.id}
            posting={posting}
            eligibility={eligibility}
            isSaved={savedIds.has(posting.id)}
            onToggleSave={handleToggleSave}
          />
        ))}
      </FilterableList>
    </div>
  );
}
