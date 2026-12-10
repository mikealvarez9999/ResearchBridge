export default function HomePage() {
  return (
    <main
      id="main-content"
      className="flex min-h-screen items-center justify-center bg-[var(--surface-canvas)] p-8 text-[var(--ink-primary)]"
    >
      <div className="rb-card p-6">
        <h1 className="font-heading text-2xl font-semibold">ResearchBridge</h1>
        <p className="mt-2 text-sm text-[var(--ink-secondary)]">
          Department of CSE, Independent University, Bangladesh
        </p>
      </div>
    </main>
  );
}
