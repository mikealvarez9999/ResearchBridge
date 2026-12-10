"use client";

import { Toast, toast } from "@heroui/react";

export interface NotifyToastOptions {
  description?: string;
  variant?: "default" | "accent" | "success" | "warning" | "danger";
  undoLabel?: string;
  onUndo?: () => void;
  timeout?: number;
}

/**
 * Polite ARIA toast helper built on HeroUI v3 Toast queue.
 * Supports optional Undo button for Nielsen H-3 user control and freedom.
 */
export function notifyToast(title: string, options: NotifyToastOptions = {}) {
  const { description, variant = "default", undoLabel = "Undo", onUndo, timeout = 4500 } = options;

  return toast(title, {
    description,
    variant,
    timeout,
    actionProps: onUndo
      ? {
          children: undoLabel,
          onPress: onUndo,
        }
      : undefined,
  });
}

/**
 * Global ToastRegion mounted once inside Providers.
 */
export function ToastRegion() {
  return <Toast.Provider placement="bottom end" maxVisibleToasts={3} />;
}
