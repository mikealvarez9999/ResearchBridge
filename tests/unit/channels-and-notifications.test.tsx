import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ChannelListClient } from "@/components/channels/ChannelListClient";
import { ChannelThreadClient } from "@/components/channels/ChannelThreadClient";
import { NotificationsCenterClient } from "@/components/notifications/NotificationsCenterClient";
import { createDemoStoreRepository } from "@/lib/data/demo-store";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe("Channels & Notifications UI", () => {
  beforeEach(async () => {
    const repo = createDemoStoreRepository();
    await repo.resetDemoData();
  });

  it("renders student channel list with origin badge, preview, unread count, and search", () => {
    render(<ChannelListClient role="student" />);

    expect(
      screen.getByText(
        "Lightweight Diabetic Retinopathy Screening for Rural Clinics"
      )
    ).toBeInTheDocument();
    expect(
      screen.getAllByText("Accepted Application").length
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(/1 unread/i).length).toBeGreaterThan(0);

    const search = screen.getByLabelText(
      /Search channels by title, participant, or semester/i
    );
    fireEvent.change(search, { target: { value: "nonexistent-topic" } });
    expect(
      screen.getByText("No channels match your search")
    ).toBeInTheDocument();
  });

  it("blocks non-members on /channels/[projectId] with polite restricted state", async () => {
    const repo = createDemoStoreRepository();
    await repo.switchDemoRole("staff");

    render(<ChannelThreadClient projectId="chan-retinal-screening" />);

    expect(
      screen.getByText("Access restricted to project members")
    ).toBeInTheDocument();
  });

  it("allows members to send messages, validate https links, and save scratchpad", async () => {
    render(<ChannelThreadClient projectId="chan-retinal-screening" />);

    const textarea = screen.getByLabelText("New message");
    fireEvent.change(textarea, {
      target: { value: "Sharing the updated MobileViT calibration table." },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send message/i }));

    await waitFor(() => {
      expect(
        screen.getByText("Sharing the updated MobileViT calibration table.")
      ).toBeInTheDocument();
    });

    // Pin external link validates https://
    fireEvent.click(screen.getByRole("button", { name: /Add link/i }));
    fireEvent.change(screen.getByLabelText("Label"), {
      target: { value: "Insecure" },
    });
    fireEvent.change(screen.getByLabelText("HTTPS URL"), {
      target: { value: "http://example.com/bad" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Pin external link/i })
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/https:\/\//i);

    // Save scratchpad
    const scratchpad = screen.getByLabelText(
      "Quick Meeting Decisions scratchpad"
    );
    fireEvent.change(scratchpad, {
      target: { value: "Freeze dataset split by Dec 15." },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Save decisions/i })
    );

    await waitFor(async () => {
      const repo = createDemoStoreRepository();
      const ch = await repo.getChannel(
        "chan-retinal-screening",
        "user-student-tahsin"
      );
      expect(ch?.scratchpad).toBe("Freeze dataset split by Dec 15.");
    });
  });

  it("renders WAI-ARIA category tabs and mark-read actions in NotificationsCenterClient", async () => {
    render(<NotificationsCenterClient />);

    expect(
      screen.getByRole("tablist", { name: "Notification categories" })
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /All/i })).toHaveAttribute(
      "aria-selected",
      "true"
    );

    const channelsTab = screen.getByRole("tab", { name: /Channels/i });
    fireEvent.click(channelsTab);
    expect(channelsTab).toHaveAttribute("aria-selected", "true");
    expect(
      screen.getByText(/New pinned protocol in Diabetic Retinopathy Screening/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Mark all read/i }));
    await waitFor(() => {
      expect(screen.getByText(/0 unread/i)).toBeInTheDocument();
    });
  });
});
