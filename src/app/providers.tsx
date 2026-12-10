"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ThemeProvider } from "next-themes";
import { RouterProvider } from "@heroui/react";
import { LazyMotion, MotionConfig, domAnimation } from "motion/react";

export function Providers({ children }: { children: ReactNode }) {
  const router = useRouter();

  return (
    <ThemeProvider
      attribute="data-theme"
      defaultTheme="light"
      themes={["light", "dark", "high-contrast"]}
      enableSystem={false}
    >
      <RouterProvider navigate={router.push}>
        <LazyMotion features={domAnimation}>
          <MotionConfig reducedMotion="user">{children}</MotionConfig>
        </LazyMotion>
      </RouterProvider>
    </ThemeProvider>
  );
}
