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
  const {
    description,
    variant = "default",
    undoLabel = "Undo",
    onUndo,
    timeout = 3200,
  } = options;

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
 * Positioned top-center in the header band so it does not cover bottom form
 * buttons or mobile navigation, and clicking any toast dismisses it immediately.
 */
export function ToastRegion() {
  return (
    <Toast.Provider
      placement="top"
      maxVisibleToasts={1}
      width={400}
      className="!top-2 !z-50"
    >
      {(renderProps) => {
        const { actionProps, description, indicator, title, variant } =
          renderProps.toast.content ?? {};
        const key = renderProps.toast.key;

        return (
          <Toast
            toast={renderProps.toast}
            variant={variant}
            onClick={(event) => {
              const target = event.target as HTMLElement | null;
              if (target?.closest("button")) return;
              toast.close(key);
            }}
            className="cursor-pointer shadow-lg"
          >
            {indicator === null ? null : (
              <Toast.Indicator variant={variant}>{indicator}</Toast.Indicator>
            )}
            <Toast.Content>
              {title ? <Toast.Title>{title}</Toast.Title> : null}
              {description ? (
                <Toast.Description>{description}</Toast.Description>
              ) : null}
            </Toast.Content>
            {actionProps?.children ? (
              <Toast.ActionButton
                {...actionProps}
                onPress={(e) => {
                  actionProps.onPress?.(e);
                  toast.close(key);
                }}
              >
                {actionProps.children}
              </Toast.ActionButton>
            ) : null}
            <Toast.CloseButton onPress={() => toast.close(key)} />
          </Toast>
        );
      }}
    </Toast.Provider>
  );
}
