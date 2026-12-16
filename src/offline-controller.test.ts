import { expect, test, vi } from "vitest";
import { createHash } from "node:crypto";
import type { ContentDataset, ContentPlan, ExpectedContent } from "../shared/types/content";
import type { ContentStore, ContentWriteScope } from "./content-store";
import { ContentError, inspectSnapshot } from "./snapshot-validation";
import { SnapshotAttemptBudget } from "./snapshot-attempts";
import { createOfflineSnapshotController } from "./offline-controller";
import { snapshotFixture, snapshotLimits } from "../tests/snapshot-fixture";

const hash = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

async function setup() {
  const fixture = snapshotFixture();
  const read = async (sha256: string) => {
    const bytes = fixture.objects[sha256];
    if (!bytes) throw new Error("Missing synthetic object");
    return bytes;
  };
  const candidate = await inspectSnapshot(fixture.descriptorBytes, read, snapshotLimits());
  const stored = new Map<string, Uint8Array>();
  const state: ContentDataset = {
    control: {
      formatVersion: 1, epoch: "10000000-0000-4000-8000-000000000001",
      revision: 0, active: null, target: null, retired: [],
    },
    snapshots: [], objects: [],
  };
  const snapshot = () => ({
    ...structuredClone(state),
    objects: [...stored].map(([sha256, bytes]) => ({ sha256, encodedBytes: bytes.length })),
  });
  const writer: ContentWriteScope = {
    begin: vi.fn(async (plan: ContentPlan) => {
      state.snapshots = [structuredClone(plan)];
      state.control.target = { reference: { ...plan.reference }, phase: "downloading" };
      state.control.revision += 1;
      return snapshot();
    }),
    phase: vi.fn(async (phase: "downloading" | "paused") => {
      if (!state.control.target) throw new Error("No target");
      state.control.target.phase = phase;
      state.control.revision += 1;
      return snapshot();
    }),
    putObject: vi.fn(async (sha256: string, bytes: Uint8Array) => {
      const required = state.snapshots[0]?.required.find(o => o.sha256 === sha256);
      if (!required || bytes.length !== required.encodedBytes || hash(bytes) !== sha256) {
        throw new ContentError("integrity", "Invalid synthetic checkpoint");
      }
      stored.set(sha256, new Uint8Array(bytes));
      state.control.revision += 1;
      return snapshot();
    }),
    repairObject: vi.fn(async (sha256: string, bytes: Uint8Array) => {
      const required = state.snapshots[0]?.required.find(o => o.sha256 === sha256);
      if (!required || bytes.length !== required.encodedBytes || hash(bytes) !== sha256) {
        throw new ContentError("integrity", "Invalid synthetic repair checkpoint");
      }
      stored.set(sha256, new Uint8Array(bytes));
      state.control.revision += 1;
      return snapshot();
    }),
    readObject: vi.fn(async (sha256: string) => {
      const bytes = stored.get(sha256);
      if (!bytes || hash(bytes) !== sha256) throw new ContentError("integrity", "Invalid synthetic stored bytes");
      return new Uint8Array(bytes);
    }),
    remove: vi.fn(async () => {
      if (state.control.active) state.control.retired.push(state.control.active);
      state.control.active = null;
      state.control.target = null;
      state.control.revision += 1;
      return snapshot();
    }),
    dropTarget: vi.fn(async () => snapshot()),
    activate: vi.fn(async validate => {
      const target = state.control.target;
      const plan = target && state.snapshots.find(v => v.reference.sequence === target.reference.sequence &&
        v.reference.manifestSha256 === target.reference.manifestSha256);
      if (!plan) throw new ContentError("target", "Missing target");
      await validate(structuredClone(plan), writer.readObject);
      state.control.active = { ...plan.reference };
      state.control.target = null;
      state.control.revision += 1;
      return snapshot();
    }),
    collect: vi.fn(async () => {
      const removed = state.control.retired.splice(0);
      return { removed, deferred: [] };
    }),
  };
  const store: Pick<ContentStore, "snapshot" | "withActiveReader" | "withWriter"> = {
    snapshot: vi.fn(async () => snapshot()),
    withActiveReader: async work => {
      if (!state.control.active) throw new ContentError("unprepared", "No active snapshot");
      const plan = state.snapshots.find(v => v.reference.sequence === state.control.active!.sequence &&
        v.reference.manifestSha256 === state.control.active!.manifestSha256);
      if (!plan) throw new ContentError("invalid", "Active snapshot missing");
      return work(structuredClone(plan), writer.readObject);
    },
    withWriter: async (_expected: ExpectedContent, work) => work(writer),
  };
  const fetcher = vi.fn(async (url: string) => {
    const sha256 = url.split("/").pop()?.split(".")[0];
    const bytes = sha256 && fixture.objects[sha256];
    if (!bytes) return new Response("missing", { status: 404 });
    const response = new Response(bytes.slice(), { status: 200, headers: { "content-length": String(bytes.length) } });
    Object.defineProperty(response, "url", { value: url });
    return response;
  });
  vi.stubGlobal("fetch", fetcher);
  const staging = {
    publicationBaseUrl: "https://snapshot.invalid/publication/",
    transferLimits: {
      maxBundleMembers: 100, maxBundleEncodedBytes: 32768,
      maxExtraBytes: 8192, maxExtraPercent: 25, maxTransferEncodedBytes: 131072,
    },
    attemptOptions: {
      httpLimits: { maxEncodedBytes: 32768, noProgressTimeoutMs: 30000, totalTimeoutMs: 120000 },
      maxAttemptEncodedBytes: 131072, retryAfterReadable: true,
      isTransientNetworkError: () => false,
      retryPolicy: { maxAttempts: 2, backoffMs: [0], jitterPercent: 0, maxAutomaticWaitMs: 120000 },
    },
    concurrency: 2,
  };
  return { fixture, candidate, stored, state, store, staging };
}

test("offline controller manages full prepare -> read -> degraded -> repair -> remove lifecycle", async () => {
  const { fixture, candidate, stored, store, staging } = await setup();
  const controller = createOfflineSnapshotController(store, snapshotLimits());
  const phases: string[] = [];
  const unsubscribe = controller.subscribe(s => phases.push(s.phase));

  expect((await controller.refresh()).status).toBe("unprepared");
  expect(controller.state().phase).toBe("unprepared");

  await controller.prepare(candidate, staging, new SnapshotAttemptBudget(131072));
  expect(controller.state().phase).toBe("ready");
  const catalog = await controller.readCatalog();
  expect(catalog.entries).toEqual(fixture.manifest.catalog);
  const item = await controller.readItem(fixture.items[0]!.lyricId);
  expect(item).toEqual(fixture.items[0]);

  stored.delete(fixture.manifest.catalog[0]!.item);
  expect((await controller.refresh()).status).toBe("degraded");
  expect(controller.state().readiness?.repairable).toBe(true);

  await controller.repair(staging, new SnapshotAttemptBudget(131072));
  expect(controller.state().phase).toBe("ready");

  await controller.remove();
  expect(controller.state().phase).toBe("unprepared");
  expect(phases).toContain("downloading");
  expect(phases).toContain("repairing");
  expect(phases).toContain("removing");
  unsubscribe();
});
