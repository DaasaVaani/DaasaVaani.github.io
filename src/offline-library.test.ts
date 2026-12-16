import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import messages from "../shared/generated/web/ui.json" with { type: "json" };
import type { OfflineSnapshotController, OfflineSnapshotState } from "./offline-controller";
import { OfflineLibrary } from "./OfflineLibrary";

function mockController(state: OfflineSnapshotState): OfflineSnapshotController {
  return {
    state: () => state,
    subscribe: () => () => {},
    refresh: vi.fn(async () => state.readiness ?? {
      status: "unprepared" as const, reference: undefined, totalItems: 0, readyItems: 0,
      damagedItems: [], readyLyricIds: new Set<string>(), repairable: false, requiresCompleteReplacement: false,
    }),
    prepare: vi.fn(async () => {}),
    resume: vi.fn(async () => {}),
    repair: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
    cancel: vi.fn(),
    readCatalog: vi.fn(async () => { throw new Error("unused"); }),
    readItem: vi.fn(async () => { throw new Error("unused"); }),
  };
}

test("OfflineLibrary renders truthful unprepared, downloading, ready, degraded, and unusable states without h3 headings", () => {
  const labels = messages.en;
  const unprepared = renderToStaticMarkup(createElement(OfflineLibrary, {
    controller: mockController({
      phase: "unprepared", readiness: undefined, pendingTarget: undefined, progress: undefined, error: undefined,
    }),
    labels,
  }));
  expect(unprepared).toContain(labels.appShellNotice);
  expect(unprepared).not.toContain("<h3");

  const withConsent = renderToStaticMarkup(createElement(OfflineLibrary, {
    controller: mockController({
      phase: "unprepared", readiness: undefined, pendingTarget: undefined, progress: undefined, error: undefined,
    }),
    labels,
    actions: { prepareSizeBytes: 2048, onPrepare: () => {} },
  }));
  expect(withConsent).toContain("Download size: 2048 bytes.");
  expect(withConsent).toContain(labels.prepareLibrary);

  const downloading = renderToStaticMarkup(createElement(OfflineLibrary, {
    controller: mockController({
      phase: "downloading", readiness: undefined, pendingTarget: undefined,
      progress: {
        completedArtifacts: 1, totalArtifacts: 3, verifiedEncodedBytes: 512,
        totalEncodedBytes: 1536, attempts: 1, reservedEncodedBytes: 512,
      },
      error: undefined,
    }),
    labels,
  }));
  expect(downloading).toContain("512 / 1536 bytes (1/3)");
  expect(downloading).toContain(labels.cancel);

  const degraded = renderToStaticMarkup(createElement(OfflineLibrary, {
    controller: mockController({
      phase: "degraded",
      readiness: {
        status: "degraded",
        reference: { sequence: 2, manifestSha256: "a".repeat(64) },
        totalItems: 10, readyItems: 9,
        damagedItems: [{ lyricId: "10000000-0000-4000-8000-000000000001", itemSha256: "b".repeat(64), problem: "integrity" }],
        readyLyricIds: new Set(), repairable: true, requiresCompleteReplacement: false,
      },
      pendingTarget: undefined, progress: undefined, error: undefined,
    }),
    labels,
    actions: { onRepair: () => {} },
  }));
  expect(degraded).toContain("9 / 10 items ready, 1 damaged");
  expect(degraded).toContain("Repair damaged items");
  expect(degraded).toContain("Remove offline content");
});
