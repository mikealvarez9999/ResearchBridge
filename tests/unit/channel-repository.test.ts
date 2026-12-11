import { beforeEach, describe, expect, it } from "vitest";
import { createDemoStoreRepository } from "@/lib/data/demo-store";

const STUDENT_TAHSIN = "user-student-tahsin";
const STUDENT_RAISA = "user-student-raisa";
const FACULTY_FARHANA = "user-faculty-farhana";
const STAFF_NABILA = "user-staff-nabila";
const CHANNEL_RETINAL = "chan-retinal-screening";

describe("ResearchChannel repository operations", () => {
  const sessionId = "test-channel-repo";

  beforeEach(async () => {
    const repo = createDemoStoreRepository(sessionId);
    await repo.resetDemoData();
  });

  it("allows project members (student and faculty) to read channel and messages", async () => {
    const repo = createDemoStoreRepository(sessionId);

    const asStudent = await repo.getChannel(CHANNEL_RETINAL, STUDENT_TAHSIN);
    expect(asStudent).not.toBeNull();
    expect(asStudent?.origin).toBe("accepted_application");

    const asFaculty = await repo.getChannel(CHANNEL_RETINAL, FACULTY_FARHANA);
    expect(asFaculty?.id).toBe(CHANNEL_RETINAL);

    const messages = await repo.listChannelMessages(CHANNEL_RETINAL, STUDENT_TAHSIN);
    expect(messages.length).toBeGreaterThanOrEqual(2);
    expect(
      new Date(messages[0]!.createdAt).getTime() <=
        new Date(messages[1]!.createdAt).getTime()
    ).toBe(true);
  });

  it("blocks non-members (other students or staff) from reading or mutating a channel", async () => {
    const repo = createDemoStoreRepository(sessionId);

    await expect(
      repo.getChannel(CHANNEL_RETINAL, STUDENT_RAISA)
    ).rejects.toThrow(/FORBIDDEN|not allowed|member/i);

    await expect(
      repo.listChannelMessages(CHANNEL_RETINAL, STAFF_NABILA)
    ).rejects.toThrow(/FORBIDDEN|not allowed|member/i);

    await expect(
      repo.sendChannelMessage({
        channelId: CHANNEL_RETINAL,
        senderId: STUDENT_RAISA,
        body: "Unauthorized message",
      })
    ).rejects.toThrow(/FORBIDDEN|not allowed|member/i);

    await expect(
      repo.addChannelLink({
        channelId: CHANNEL_RETINAL,
        actorId: STAFF_NABILA,
        label: "External",
        url: "https://example.com",
        category: "other",
      })
    ).rejects.toThrow(/FORBIDDEN|not allowed|member/i);

    await expect(
      repo.saveChannelScratchpad(CHANNEL_RETINAL, STUDENT_RAISA, "Hijacked note")
    ).rejects.toThrow(/FORBIDDEN|not allowed|member/i);
  });

  it("sends a message chronologically and notifies the other participant", async () => {
    const repo = createDemoStoreRepository(sessionId);

    const sent = await repo.sendChannelMessage({
      channelId: CHANNEL_RETINAL,
      senderId: STUDENT_TAHSIN,
      body: "Uploaded the confusion matrix for Fold 3.",
    });

    expect(sent.senderId).toBe(STUDENT_TAHSIN);
    expect(sent.body).toContain("Fold 3");

    const messages = await repo.listChannelMessages(CHANNEL_RETINAL, FACULTY_FARHANA);
    expect(messages[messages.length - 1]?.id).toBe(sent.id);

    const facultyNotifs = await repo.listNotifications(FACULTY_FARHANA);
    expect(
      facultyNotifs.some(
        (n) =>
          n.category === "channels" &&
          n.actionUrl === `/channels/${CHANNEL_RETINAL}`
      )
    ).toBe(true);

    // Sender has 0 unread; recipient has 1 unread
    const asSender = await repo.getChannel(CHANNEL_RETINAL, STUDENT_TAHSIN);
    const asRecipient = await repo.getChannel(CHANNEL_RETINAL, FACULTY_FARHANA);
    expect(asSender?.unreadByUserId?.[STUDENT_TAHSIN]).toBe(0);
    expect(asRecipient?.unreadByUserId?.[FACULTY_FARHANA]).toBe(1);
  });

  it("rejects empty messages", async () => {
    const repo = createDemoStoreRepository(sessionId);

    await expect(
      repo.sendChannelMessage({
        channelId: CHANNEL_RETINAL,
        senderId: STUDENT_TAHSIN,
        body: "   ",
      })
    ).rejects.toThrow();
  });

  it("validates https-only URLs when adding channel links and supports removal", async () => {
    const repo = createDemoStoreRepository(sessionId);

    await expect(
      repo.addChannelLink({
        channelId: CHANNEL_RETINAL,
        actorId: STUDENT_TAHSIN,
        label: "Insecure link",
        url: "http://example.com/data.csv",
        category: "dataset",
      })
    ).rejects.toThrow(/https/i);

    await expect(
      repo.addChannelLink({
        channelId: CHANNEL_RETINAL,
        actorId: STUDENT_TAHSIN,
        label: "Script injection",
        url: "javascript:alert(1)",
        category: "other",
      })
    ).rejects.toThrow(/https/i);

    const added = await repo.addChannelLink({
      channelId: CHANNEL_RETINAL,
      actorId: FACULTY_FARHANA,
      label: "Ablation Results Sheet",
      url: "https://docs.google.com/spreadsheets/d/ablation-2027",
      category: "dataset",
    });

    expect(added.hostDomain).toBe("docs.google.com");
    expect(added.addedByName).toBe("Dr. Farhana Hossain");

    const afterAdd = await repo.getChannel(CHANNEL_RETINAL, STUDENT_TAHSIN);
    expect(afterAdd?.links.some((l) => l.id === added.id)).toBe(true);

    await repo.removeChannelLink(CHANNEL_RETINAL, added.id, STUDENT_TAHSIN);
    const afterRemove = await repo.getChannel(CHANNEL_RETINAL, STUDENT_TAHSIN);
    expect(afterRemove?.links.some((l) => l.id === added.id)).toBe(false);
  });

  it("persists Quick Meeting Decisions scratchpad and syncs pinnedDecisions", async () => {
    const repo = createDemoStoreRepository(sessionId);

    const updated = await repo.saveChannelScratchpad(
      CHANNEL_RETINAL,
      FACULTY_FARHANA,
      "Freeze ResNet-18 baseline by Friday.\nPrepare IRB exemption draft."
    );

    expect(updated.scratchpad).toContain("Freeze ResNet-18 baseline");
    expect(updated.pinnedDecisions).toEqual([
      "Freeze ResNet-18 baseline by Friday.",
      "Prepare IRB exemption draft.",
    ]);

    const refetched = await repo.getChannel(CHANNEL_RETINAL, STUDENT_TAHSIN);
    expect(refetched?.scratchpad).toBe(updated.scratchpad);
  });
});
