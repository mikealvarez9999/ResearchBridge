"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Pencil, Plus, ShieldCheck, UserPlus } from "lucide-react";
import { AppButton } from "@/components/ui/AppButton";
import { AppModal } from "@/components/ui/AppModal";
import { notifyToast } from "@/components/ui/ToastRegion";

export interface AdminFacultyItem {
  id: string;
  name: string;
  email: string;
  designation: string;
  officeRoom: string;
  department: string;
  education: string;
  researchAreas: string[];
  status: string;
}

export function AdminFacultyClient({
  adminEmail,
  initialFaculty,
}: {
  adminEmail: string;
  initialFaculty: AdminFacultyItem[];
}) {
  const [facultyList, setFacultyList] =
    useState<AdminFacultyItem[]>(initialFaculty);
  const [search, setSearch] = useState("");

  // Create form state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [designation, setDesignation] = useState("Assistant Professor, Dept. of CSE");
  const [officeRoom, setOfficeRoom] = useState("");
  const [department, setDepartment] = useState("CSE");
  const [education, setEducation] = useState("");
  const [researchAreasInput, setResearchAreasInput] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Edit modal state
  const [editing, setEditing] = useState<AdminFacultyItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesignation, setEditDesignation] = useState("");
  const [editOfficeRoom, setEditOfficeRoom] = useState("");
  const [editDepartment, setEditDepartment] = useState("CSE");
  const [editEducation, setEditEducation] = useState("");
  const [editResearchAreas, setEditResearchAreas] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const visibleFaculty = facultyList.filter((f) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      f.name.toLowerCase().includes(q) ||
      f.email.toLowerCase().includes(q) ||
      f.designation.toLowerCase().includes(q) ||
      f.researchAreas.some((a) => a.toLowerCase().includes(q))
    );
  });

  function parseAreas(raw: string): string[] {
    return raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setIsCreating(true);
    try {
      const res = await fetch("/api/admin/faculty", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          designation,
          officeRoom,
          department,
          education,
          researchAreas: parseAreas(researchAreasInput),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        faculty?: AdminFacultyItem;
        message?: string;
      } | null;

      if (!res.ok || !data?.faculty) {
        notifyToast(data?.message ?? "Could not create faculty profile.", {
          variant: "danger",
        });
        return;
      }

      setFacultyList((prev) =>
        [data.faculty!, ...prev].sort((a, b) => a.name.localeCompare(b.name))
      );
      setName("");
      setEmail("");
      setOfficeRoom("");
      setEducation("");
      setResearchAreasInput("");
      notifyToast("Faculty profile created", {
        description: `${data.faculty.name} can now sign in directly with Google.`,
        variant: "success",
      });
    } finally {
      setIsCreating(false);
    }
  }

  function openEdit(item: AdminFacultyItem) {
    setEditing(item);
    setEditName(item.name);
    setEditDesignation(item.designation);
    setEditOfficeRoom(item.officeRoom);
    setEditDepartment(item.department);
    setEditEducation(item.education);
    setEditResearchAreas(item.researchAreas.join(", "));
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setIsSavingEdit(true);
    try {
      const res = await fetch("/api/admin/faculty", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: editing.id,
          name: editName,
          designation: editDesignation,
          officeRoom: editOfficeRoom,
          department: editDepartment,
          education: editEducation,
          researchAreas: parseAreas(editResearchAreas),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        faculty?: AdminFacultyItem;
        message?: string;
      } | null;

      if (!res.ok || !data?.faculty) {
        notifyToast(data?.message ?? "Could not update faculty profile.", {
          variant: "danger",
        });
        return;
      }

      setFacultyList((prev) =>
        prev.map((f) => (f.id === data.faculty!.id ? data.faculty! : f))
      );
      setEditing(null);
      notifyToast("Faculty profile updated", { variant: "success" });
    } finally {
      setIsSavingEdit(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-soft-fg)]">
            <ShieldCheck className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            Admin Directory · {adminEmail}
          </span>
          <h1 className="font-heading text-[length:var(--text-page-title)] font-semibold text-[var(--ink-primary)]">
            Faculty Directory Management
          </h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Create and maintain pre-provisioned faculty accounts. Faculty members sign in directly without self-registration or onboarding.
          </p>
        </div>

        <Link
          href="/admin/demo/select"
          className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
        >
          <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to Admin Controls</span>
        </Link>
      </div>

      {/* Create New Faculty Form */}
      <section className="rb-card p-5 sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 font-heading text-lg font-semibold text-[var(--ink-primary)]">
          <UserPlus className="size-4 text-[var(--accent-primary)]" strokeWidth={1.75} aria-hidden="true" />
          <span>Add new faculty profile</span>
        </h2>

        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-xs font-medium text-[var(--ink-primary)]">
            <span>Full name</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Dr. Jane Doe"
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </label>

          <label className="space-y-1 text-xs font-medium text-[var(--ink-primary)]">
            <span>IUB Email</span>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jane.doe@iub.edu.bd"
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </label>

          <label className="space-y-1 text-xs font-medium text-[var(--ink-primary)]">
            <span>Title / Designation</span>
            <input
              required
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              placeholder="Assistant Professor, Dept. of CSE"
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-medium text-[var(--ink-primary)]">
              <span>Office room</span>
              <input
                value={officeRoom}
                onChange={(e) => setOfficeRoom(e.target.value)}
                placeholder="BC 5012"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              />
            </label>

            <label className="space-y-1 text-xs font-medium text-[var(--ink-primary)]">
              <span>Department</span>
              <input
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="CSE"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              />
            </label>
          </div>

          <label className="space-y-1 text-xs font-medium text-[var(--ink-primary)] sm:col-span-2">
            <span>Education</span>
            <input
              value={education}
              onChange={(e) => setEducation(e.target.value)}
              placeholder="PhD in Computer Science, University of ..."
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </label>

          <label className="space-y-1 text-xs font-medium text-[var(--ink-primary)] sm:col-span-2">
            <span>Research areas (comma-separated)</span>
            <input
              value={researchAreasInput}
              onChange={(e) => setResearchAreasInput(e.target.value)}
              placeholder="Machine Learning, Computer Vision, NLP"
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </label>

          <div className="flex justify-end sm:col-span-2">
            <AppButton
              type="submit"
              variant="primary"
              isLoading={isCreating}
              loadingLabel="Creating..."
              leftIcon={<Plus className="size-4" strokeWidth={1.75} />}
            >
              Create faculty profile
            </AppButton>
          </div>
        </form>
      </section>

      {/* Existing Faculty List */}
      <section className="rb-card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-heading text-lg font-semibold text-[var(--ink-primary)]">
            Provisioned faculty ({facultyList.length})
          </h2>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by name, email, or area..."
            className="w-full max-w-xs rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-1.5 text-sm text-[var(--ink-primary)]"
          />
        </div>

        <ul className="divide-y divide-[var(--border-default)]">
          {visibleFaculty.map((f) => (
            <li
              key={f.id}
              className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 space-y-1">
                <p className="font-semibold text-[var(--ink-primary)]">
                  {f.name}{" "}
                  <span className="font-mono-id text-xs font-normal text-[var(--ink-muted)]">
                    ({f.email})
                  </span>
                </p>
                <p className="text-xs text-[var(--ink-secondary)]">
                  {f.designation}
                  {f.officeRoom ? ` · Room ${f.officeRoom}` : ""}
                  {f.education ? ` · ${f.education}` : ""}
                </p>
                {f.researchAreas.length > 0 ? (
                  <p className="text-xs text-[var(--ink-muted)]">
                    Areas: {f.researchAreas.join(", ")}
                  </p>
                ) : null}
              </div>

              <AppButton
                variant="outline"
                size="sm"
                onPress={() => openEdit(f)}
                leftIcon={<Pencil className="size-3.5" strokeWidth={1.75} />}
                className="shrink-0"
              >
                Edit
              </AppButton>
            </li>
          ))}
        </ul>
      </section>

      {/* Edit Faculty Modal */}
      <AppModal
        isOpen={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
        title={editing ? `Edit ${editing.name}` : "Edit faculty"}
        subtitle={editing?.email}
        size="md"
      >
        <form onSubmit={handleSaveEdit} className="space-y-3">
          <label className="block space-y-1 text-xs font-medium text-[var(--ink-primary)]">
            <span>Full name</span>
            <input
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </label>
          <label className="block space-y-1 text-xs font-medium text-[var(--ink-primary)]">
            <span>Title / Designation</span>
            <input
              required
              value={editDesignation}
              onChange={(e) => setEditDesignation(e.target.value)}
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1 text-xs font-medium text-[var(--ink-primary)]">
              <span>Office room</span>
              <input
                value={editOfficeRoom}
                onChange={(e) => setEditOfficeRoom(e.target.value)}
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[var(--ink-primary)]">
              <span>Department</span>
              <input
                value={editDepartment}
                onChange={(e) => setEditDepartment(e.target.value)}
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              />
            </label>
          </div>
          <label className="block space-y-1 text-xs font-medium text-[var(--ink-primary)]">
            <span>Education</span>
            <input
              value={editEducation}
              onChange={(e) => setEditEducation(e.target.value)}
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </label>
          <label className="block space-y-1 text-xs font-medium text-[var(--ink-primary)]">
            <span>Research areas (comma-separated)</span>
            <input
              value={editResearchAreas}
              onChange={(e) => setEditResearchAreas(e.target.value)}
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <AppButton
              type="button"
              variant="outline"
              onPress={() => setEditing(null)}
            >
              Cancel
            </AppButton>
            <AppButton
              type="submit"
              variant="primary"
              isLoading={isSavingEdit}
              loadingLabel="Saving..."
            >
              Save changes
            </AppButton>
          </div>
        </form>
      </AppModal>
    </div>
  );
}
