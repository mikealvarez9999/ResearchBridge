import { describe, expect, it } from "vitest";
import { createDemoStoreRepository } from "@/lib/data/demo-store";
import { DEMO_ROLE_USER_IDS } from "@/lib/data/seed-fixtures";
import { buildProposalTimelineSteps } from "@/lib/proposals/timeline";
import type { IdeaProposal } from "@/lib/types/domain";

describe("Proposal Targeting & Lifecycle (Task 2.4)", () => {
  const studentId = DEMO_ROLE_USER_IDS.student;

  it("locks proposal to exactly one faculty with acceptingProposals === true and rejects closed or unknown faculty", async () => {
    const repo = createDemoStoreRepository("prop-test-1");

    // Dr. Mahbub Alam has acceptingProposals: false in seed fixtures
    await expect(
      repo.submitIdeaProposal({
        draftId: "draft-iot-1",
        studentId,
        facultyId: "user-faculty-mahbub",
        title: "Edge Telemetry Node for Lab Energy Monitoring",
        problem: "Lab power usage is not tracked per bench in real time.",
        approach: "Deploy low-cost ESP32 current sensors with MQTT aggregation.",
        expectedOutcome: "Live dashboard and anomaly alerts for lab managers.",
        teammateIubIds: [],
        availabilitySummary: "Sun & Tue 2:00 PM to 4:00 PM",
      })
    ).rejects.toThrow(/not accepting/i);

    // Unknown faculty ID
    await expect(
      repo.submitIdeaProposal({
        draftId: "draft-unknown-1",
        studentId,
        facultyId: "user-faculty-does-not-exist",
        title: "Edge Telemetry Node for Lab Energy Monitoring",
        problem: "Lab power usage is not tracked per bench in real time.",
        approach: "Deploy low-cost ESP32 current sensors with MQTT aggregation.",
        expectedOutcome: "Live dashboard and anomaly alerts for lab managers.",
        teammateIubIds: [],
        availabilitySummary: "Sun & Tue 2:00 PM to 4:00 PM",
      })
    ).rejects.toThrow(/NOT_FOUND/i);

    // Dr. Farhana Hossain has acceptingProposals: true
    const created = await repo.submitIdeaProposal({
      draftId: "draft-farhana-1",
      studentId,
      facultyId: "user-faculty-farhana",
      title: "Explainable Retinal Triage for Rural Clinics",
      problem: "Rural technicians lack confidence in black-box screening outputs.",
      approach: "Pair lightweight MobileNetV3 with Grad-CAM visual overlays.",
      expectedOutcome: "Clinician-tested triage prototype with explanations.",
      supportingUrl: "https://github.com/tahsin-iub/retinal-explain",
      teammateIubIds: ["2120843"],
      availabilitySummary: "Mon & Wed 11:00 AM to 1:00 PM",
    });

    expect(created.facultyId).toBe("user-faculty-farhana");
    expect(created.facultyName).toBe("Dr. Farhana Hossain");
    expect(created.status).toBe("sent");
    expect(created.teammateIubIds).toEqual(["2120843"]);
  });

  it("blocks duplicate active submissions for the same draftId (any status other than declined)", async () => {
    const repo = createDemoStoreRepository("prop-test-dup");

    await repo.submitIdeaProposal({
      draftId: "draft-unique-42",
      studentId,
      facultyId: "user-faculty-farhana",
      title: "Explainable Retinal Triage for Rural Clinics",
      problem: "Rural technicians lack confidence in black-box screening outputs.",
      approach: "Pair lightweight MobileNetV3 with Grad-CAM visual overlays.",
      expectedOutcome: "Clinician-tested triage prototype with explanations.",
      teammateIubIds: [],
      availabilitySummary: "Sun 10:00 AM to 12:00 PM",
    });

    await expect(
      repo.submitIdeaProposal({
        draftId: "draft-unique-42",
        studentId,
        facultyId: "user-faculty-nusrat",
        title: "Explainable Retinal Triage for Rural Clinics",
        problem: "Rural technicians lack confidence in black-box screening outputs.",
        approach: "Pair lightweight MobileNetV3 with Grad-CAM visual overlays.",
        expectedOutcome: "Clinician-tested triage prototype with explanations.",
        teammateIubIds: [],
        availabilitySummary: "Sun 10:00 AM to 12:00 PM",
      })
    ).rejects.toThrow(/DUPLICATE_PROPOSAL/i);
  });

  it("unlocks cloning to another faculty only after the original proposal has status === 'declined'", async () => {
    const repo = createDemoStoreRepository("prop-test-clone");

    // Seeded proposal prop-tahsin-bangla-ocr has status 'appointment_offered' (not declined)
    await expect(
      repo.cloneDeclinedProposal("prop-tahsin-bangla-ocr", studentId)
    ).rejects.toThrow(/declined/i);

    // Submit a proposal, then mark it declined in the session snapshot or test with a declined proposal
    const sent = await repo.submitIdeaProposal({
      draftId: "draft-clone-check",
      studentId,
      facultyId: "user-faculty-farhana",
      title: "Bangla Sign-Language Captioning on Mobile",
      problem: "Live lecture captions do not support Bangla sign-language gestures.",
      approach: "Use MediaPipe hand landmarks with a compact temporal transformer.",
      expectedOutcome: "Real-time mobile captioning demo evaluated with 12 students.",
      supportingUrl: "https://github.com/tahsin-iub/bsl-captions",
      teammateIubIds: ["2120843"],
      availabilitySummary: "Tue & Thu 2:00 PM to 4:00 PM",
    });

    // Still active ('sent') -> cannot clone
    await expect(
      repo.cloneDeclinedProposal(sent.id, studentId)
    ).rejects.toThrow(/declined/i);

    // Transition to declined via helper on DemoStoreRepository or direct test mutation
    await repo.declineProposalForTest(sent.id, "Outside my current lab capacity.");

    const cloned = await repo.cloneDeclinedProposal(sent.id, studentId);
    expect(cloned.clonedFromProposalId).toBe(sent.id);
    expect(cloned.previousFacultyId).toBe("user-faculty-farhana");
    expect(cloned.title).toBe(sent.title);
    expect(cloned.teammateIubIds).toEqual(["2120843"]);
    expect(cloned.draftId).not.toBe(sent.draftId);
  });

  it("validates supportingUrl via validateSafeHttpsUrl() and 7-digit teammateIubIds", async () => {
    const repo = createDemoStoreRepository("prop-test-validation");

    // Rejects http:// or invalid URL
    await expect(
      repo.submitIdeaProposal({
        draftId: "draft-bad-url",
        studentId,
        facultyId: "user-faculty-farhana",
        title: "Explainable Retinal Triage for Rural Clinics",
        problem: "Rural technicians lack confidence in black-box screening outputs.",
        approach: "Pair lightweight MobileNetV3 with Grad-CAM visual overlays.",
        expectedOutcome: "Clinician-tested triage prototype with explanations.",
        supportingUrl: "http://insecure.example.com/notes",
        teammateIubIds: [],
        availabilitySummary: "Sun 10:00 AM to 12:00 PM",
      })
    ).rejects.toThrow(/https/i);

    // Rejects non-7-digit teammate IUB ID
    await expect(
      repo.submitIdeaProposal({
        draftId: "draft-bad-iub",
        studentId,
        facultyId: "user-faculty-farhana",
        title: "Explainable Retinal Triage for Rural Clinics",
        problem: "Rural technicians lack confidence in black-box screening outputs.",
        approach: "Pair lightweight MobileNetV3 with Grad-CAM visual overlays.",
        expectedOutcome: "Clinician-tested triage prototype with explanations.",
        teammateIubIds: ["21114"],
        availabilitySummary: "Sun 10:00 AM to 12:00 PM",
      })
    ).rejects.toThrow(/7-digit/i);
  });

  it("supports requesting a reschedule on an offered appointment and builds proposal timeline steps", async () => {
    const repo = createDemoStoreRepository("prop-test-reschedule");

    const updated = await repo.requestProposalReschedule(
      "prop-tahsin-bangla-ocr",
      studentId,
      "I have a CSE 317 lab exam at 2:30 PM. Could we meet on Thursday morning instead?"
    );

    expect(updated.status).toBe("reschedule_requested");
    expect(updated.appointment?.status).toBe("reschedule_requested");

    const steps = buildProposalTimelineSteps(updated as IdeaProposal);
    expect(steps.length).toBeGreaterThanOrEqual(3);
    expect(steps.some((s) => s.state === "current")).toBe(true);
  });
});
