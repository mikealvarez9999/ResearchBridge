/**
 * Hex color constants for Next.js ImageResponse (Satori) routes (`opengraph-image`,
 * `icon`, `apple-icon`) and `manifest.ts`, where CSS custom properties cannot be used.
 * Values mirror Layer 1/2 institutional IUB tokens in `src/styles/tokens/primitive.css`.
 */
export const OG_THEME = {
  canvas: "#f7f8fc",
  card: "#ffffff",
  subtle: "#eef1fa",
  borderDefault: "#e2e6f3",
  borderStrong: "#cbd1e6",
  inkPrimary: "#0b0e2e",
  inkSecondary: "#464b6b",
  inkMuted: "#5e6487",
  indigo950: "#07091f",
  indigo900: "#181b54",
  indigo750: "#25287a",
  indigo700: "#2f3391",
  indigo200: "#d8e0ff",
  indigo100: "#edf1ff",
  amber500: "#f7941d",
  amber700: "#9a4a00",
  amber200: "#fde0b6",
  amber50: "#fff6eb",
  green700: "#147236",
  green200: "#bbf7d0",
  green50: "#f0fdf4",
  plum700: "#6f1f7d",
  plum200: "#e9c6f0",
  plum50: "#faf0fc",
  pureWhite: "#ffffff",
} as const;
