import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HEX_COLOR_PATTERN =
  /(?<![\w-])#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![\w-])/g;

const COLOR_FN_PATTERN = /\b(?:rgb|rgba|hsl|hsla|oklch|oklab)\s*\(/gi;

const TAILWIND_PALETTE_PATTERN =
  /\b(?:bg|text|border|ring|fill|stroke|from|via|to|divide|outline|accent|caret|decoration|shadow)-(?:(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950)|(?:white|black)(?:\/[0-9]+)?)\b/g;

const ANCHOR_OR_URL_CONTEXT = /(?:href|src|to|url)\s*[:=(]\s*["'`]?$/i;

/**
 * Scan source text for hardcoded colors or Tailwind palette utility classes.
 * @param {string} content
 * @param {string} filePath
 * @returns {Array<{ filePath: string; line: number; match: string; reason: string }>}
 */
export function findTokenViolations(content, filePath) {
  const violations = [];
  const lines = content.split(/\r?\n/);

  lines.forEach((lineText, index) => {
    const lineNumber = index + 1;
    const trimmed = lineText.trim();
    if (trimmed.startsWith("//") || trimmed.startsWith("*")) {
      return;
    }

    for (const match of lineText.matchAll(HEX_COLOR_PATTERN)) {
      const idx = match.index ?? 0;
      const prefix = lineText.slice(Math.max(0, idx - 24), idx);
      if (ANCHOR_OR_URL_CONTEXT.test(prefix)) {
        continue;
      }
      violations.push({
        filePath,
        line: lineNumber,
        match: match[0],
        reason: `Hardcoded hex color "${match[0]}" found. Use CSS custom properties (var(--...)) instead.`,
      });
    }

    for (const match of lineText.matchAll(COLOR_FN_PATTERN)) {
      violations.push({
        filePath,
        line: lineNumber,
        match: match[0],
        reason: `Hardcoded color function "${match[0]}" found. Use CSS custom properties (var(--...)) instead.`,
      });
    }

    for (const match of lineText.matchAll(TAILWIND_PALETTE_PATTERN)) {
      violations.push({
        filePath,
        line: lineNumber,
        match: match[0],
        reason: `Hardcoded Tailwind palette class "${match[0]}" found. Use semantic Layer 2/3 tokens instead.`,
      });
    }
  });

  return violations;
}

function collectFiles(dirPath, extensions = [".ts", ".tsx"]) {
  if (!fs.existsSync(dirPath)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath, extensions));
    } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results;
}

export function runTokenCheck(rootDir = process.cwd()) {
  const targetDirs = [
    path.join(rootDir, "src", "app"),
    path.join(rootDir, "src", "components"),
  ];

  const violations = [];
  for (const dir of targetDirs) {
    for (const filePath of collectFiles(dir)) {
      const content = fs.readFileSync(filePath, "utf8");
      const relPath = path.relative(rootDir, filePath);
      violations.push(...findTokenViolations(content, relPath));
    }
  }

  return violations;
}

const isDirectExecution =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  const violations = runTokenCheck();
  if (violations.length > 0) {
    console.error("Token audit failed with hardcoded color violations:");
    for (const v of violations) {
      console.error(`  ${v.filePath}:${v.line} -> ${v.reason}`);
    }
    process.exit(1);
  }
  console.log("Token audit passed: zero hardcoded colors in src/app and src/components.");
}
