import { describe, expect, it } from "vitest";
import { findTokenViolations } from "../../scripts/check-tokens.mjs";

describe("scripts/check-tokens.mjs", () => {
  it("rejects raw hex color values inside TSX components", () => {
    const sample = `
      export function Card() {
        return <div style={{ color: "#2F3391" }}>Hello</div>;
      }
    `;
    const violations = findTokenViolations(sample, "src/components/Sample.tsx");
    expect(violations.length).toBeGreaterThan(0);
    expect(violations[0].reason).toMatch(/hex/i);
  });

  it("rejects raw rgb/rgba/oklch color literals inside TSX", () => {
    const sample = `
      export function Box() {
        return <div className="bg-[rgb(47,51,145)]">Box</div>;
      }
    `;
    const violations = findTokenViolations(sample, "src/components/Box.tsx");
    expect(violations.length).toBeGreaterThan(0);
  });

  it("rejects Tailwind built-in color palette utility classes inside TSX", () => {
    const sample = `
      export function Badge() {
        return <span className="bg-indigo-800 text-gray-500 border-red-200">Pending</span>;
      }
    `;
    const violations = findTokenViolations(sample, "src/components/Badge.tsx");
    expect(violations.length).toBeGreaterThanOrEqual(3);
  });

  it("allows CSS custom properties and semantic token classes", () => {
    const sample = `
      export function CleanCard() {
        return (
          <div className="bg-[var(--surface-card)] text-[var(--ink-primary)] border border-[var(--border-default)]">
            <span className="text-[var(--accent-primary)]">ResearchBridge</span>
          </div>
        );
      }
    `;
    const violations = findTokenViolations(sample, "src/components/CleanCard.tsx");
    expect(violations).toEqual([]);
  });

  it("ignores URLs with hash fragments in JSX", () => {
    const sample = `
      export function SkipLink() {
        return <a href="#main-content">Skip to content</a>;
      }
    `;
    const violations = findTokenViolations(sample, "src/app/layout.tsx");
    expect(violations).toEqual([]);
  });
});
