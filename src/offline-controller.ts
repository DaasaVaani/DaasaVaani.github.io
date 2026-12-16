import { contentKey } from "../shared/tools/content-state.mjs";
import type { ContentReference, ExpectedContent } from "../shared/types/content";
import type { ContentStore } from "./content-store";
import {
  evaluateActiveSnapshotReadiness, readActiveSnapshotCatalog, readActiveSnapshotItem,
  type ActiveSnapshotReadiness,
} from "./snapshot-reader";
import {
  prepareAndActivateSnapshot, removeOfflineSnapshot, repairActiveSnapshotItems, resumeSnapshotTransfer,
  type SnapshotStagingOptions, type SnapshotTransferProgress,
} from "./snapshot-staging";
import type { SnapshotAttemptBudget } from "./snapshot-attempts";
import type { SnapshotCandidate, SnapshotValidationLimits } from "./snapshot-validation";

export type OfflinePhase =
  | "checking"
  | "unprepared"
  | "downloading"
  | "paused"
  | "activating"
  | "ready"
  | "degraded"
  | "repairing"
  | "unusable"
  | "removing"
  | "error";

export interface OfflineSnapshotState {
  phase: OfflinePhase;
  readiness: ActiveSnapshotReadiness | undefined;
  pendingTarget: ContentReference | undefined;
  progress: SnapshotTransferProgress | undefined;
  error: string | undefined;
}

export interface OfflineSnapshotController {
  state(): OfflineSnapshotState;
  subscribe(listener: (state: OfflineSnapshotState) => void): () => void;
  refresh(signal?: AbortSignal): Promise<ActiveSnapshotReadiness>;
  prepare(
    candidate: SnapshotCandidate,
    staging: Omit<SnapshotStagingOptions, "onProgress">,
    budget: SnapshotAttemptBudget,
  ): Promise<void>;
  resume(
    staging: Omit<SnapshotStagingOptions, "onProgress">,
    budget: SnapshotAttemptBudget,
  ): Promise<void>;
  repair(
    staging: Omit<SnapshotStagingOptions, "onProgress">,
    budget: SnapshotAttemptBudget,
  ): Promise<void>;
  remove(): Promise<void>;
  cancel(): void;
  readCatalog(signal?: AbortSignal): ReturnType<typeof readActiveSnapshotCatalog>;
  readItem(lyricId: string, signal?: AbortSignal): ReturnType<typeof readActiveSnapshotItem>;
}

const errorText = (reason: unknown) => reason instanceof Error ? reason.message : String(reason);

export function createOfflineSnapshotController(
  store: Pick<ContentStore, "snapshot" | "withActiveReader" | "withWriter">,
  validationLimits: SnapshotValidationLimits,
): OfflineSnapshotController {
  let current: OfflineSnapshotState = {
    phase: "checking",
    readiness: undefined,
    pendingTarget: undefined,
    progress: undefined,
    error: undefined,
  };
  let inflight: AbortController | null = null;
  const listeners = new Set<(state: OfflineSnapshotState) => void>();

  function emit(next: Partial<OfflineSnapshotState>) {
    current = { ...current, ...next };
    for (const listener of listeners) listener(current);
  }

  async function expectedWriter(): Promise<ExpectedContent> {
    const snap = await store.snapshot();
    return { epoch: snap.control.epoch, revision: snap.control.revision };
  }

  async function refresh(signal?: AbortSignal): Promise<ActiveSnapshotReadiness> {
    emit({ phase: "checking", error: undefined });
    try {
      const [snap, readiness] = await Promise.all([
        store.snapshot(),
        evaluateActiveSnapshotReadiness(store, validationLimits, signal),
      ]);
      const pendingTarget = snap.control.target ? { ...snap.control.target.reference } : undefined;
      const phase: OfflinePhase = pendingTarget && snap.control.target?.phase === "paused"
        ? "paused"
        : readiness.status;
      emit({ phase, readiness, pendingTarget, error: readiness.error });
      return readiness;
    } catch (reason) {
      emit({ phase: "error", error: errorText(reason) });
      throw reason;
    }
  }

  async function runExclusive(
    startPhase: OfflinePhase,
    work: (signal: AbortSignal) => Promise<void>,
  ): Promise<void> {
    if (inflight) throw new Error("An offline operation is already in progress");
    const controller = new AbortController();
    inflight = controller;
    emit({ phase: startPhase, error: undefined });
    try {
      await work(controller.signal);
    } catch (reason) {
      if (controller.signal.aborted) {
        const snap = await store.snapshot().catch(() => undefined);
        const pendingTarget = snap?.control.target ? { ...snap.control.target.reference } : undefined;
        emit({
          phase: pendingTarget ? "paused" : (current.readiness?.status ?? "unprepared"),
          pendingTarget,
          error: undefined,
        });
      } else {
        emit({ phase: "error", error: errorText(reason) });
      }
      throw reason;
    } finally {
      if (inflight === controller) inflight = null;
    }
  }

  return {
    state: () => current,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    refresh,
    async prepare(candidate, staging, budget) {
      await runExclusive("downloading", async signal => {
        const expected = await expectedWriter();
        await prepareAndActivateSnapshot(
          store, expected, candidate, validationLimits,
          { ...staging, onProgress: progress => emit({ progress }) },
          budget, signal,
        );
        emit({ progress: undefined });
        await refresh(signal);
      });
    },
    async resume(staging, budget) {
      await runExclusive("downloading", async signal => {
        const expected = await expectedWriter();
        const { candidate } = await resumeSnapshotTransfer(
          store, expected, validationLimits,
          { ...staging, onProgress: progress => emit({ progress }) },
          budget, signal,
        );
        emit({ phase: "activating" });
        await prepareAndActivateSnapshot(
          store, await expectedWriter(), candidate, validationLimits,
          { ...staging, onProgress: progress => emit({ progress }) },
          budget, signal,
        );
        emit({ progress: undefined });
        await refresh(signal);
      });
    },
    async repair(staging, budget) {
      await runExclusive("repairing", async signal => {
        const readiness = current.readiness ?? await refresh(signal);
        if (readiness.status !== "degraded" || !readiness.reference || !readiness.repairable) {
          throw new Error("Active snapshot does not have repairable item damage");
        }
        const expected = await expectedWriter();
        await repairActiveSnapshotItems(
          store, readiness.reference, expected, validationLimits,
          { ...staging, onProgress: progress => emit({ progress }) },
          budget, signal,
        );
        emit({ progress: undefined });
        await refresh(signal);
      });
    },
    async remove() {
      await runExclusive("removing", async signal => {
        const expected = await expectedWriter();
        await removeOfflineSnapshot(store, expected, signal);
        emit({ progress: undefined, pendingTarget: undefined });
        await refresh(signal);
      });
    },
    cancel() {
      inflight?.abort(new DOMException("Offline operation cancelled", "AbortError"));
    },
    readCatalog(signal) {
      return readActiveSnapshotCatalog(store, validationLimits, signal);
    },
    readItem(lyricId, signal) {
      const ref = current.readiness?.reference;
      if (!ref) throw new Error("No active offline snapshot reference");
      return readActiveSnapshotItem(store, ref, lyricId, validationLimits, signal);
    },
  };
}

export { contentKey };
