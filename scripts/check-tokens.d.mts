export interface TokenViolation {
  filePath: string;
  line: number;
  match: string;
  reason: string;
}

export function findTokenViolations(
  content: string,
  filePath: string
): TokenViolation[];

export function runTokenCheck(rootDir?: string): TokenViolation[];
