import { ContentError, contentKey } from "../shared/tools/content-state.mjs";
import { SnapshotConsumerError } from "../shared/tools/snapshot-consumer.mjs";
import type { ContentReference } from "../shared/types/content";
import type { ContentStore } from "./content-store";
import type { ListSnapshot } from "./list-transfer-types";
import { typedEntry } from "./list-transfer-types";
import {
  captureSnapshotValidationLimits, resumeSnapshot, type SnapshotItemInspection, type SnapshotValidationLimits,
} from "./snapshot-validation";

export interface ActiveSnapshotReadiness {
  status: "unprepared" | "unusable" | "degraded" | "ready";
  reference: ContentReference | undefined;
  totalItems: number;
  readyItems: number;
  damagedItems: SnapshotItemInspection[];
  readyLyricIds: ReadonlySet<string>;
  repairable: boolean;
  requiresCompleteReplacement: boolean;
  error?: string;
}

export interface ListLyricReadiness {
  status: "unprepared" | "no-lyrics" | "degraded" | "unresolved" | "ready";
  lyricEntries: number;
  placeholderEntries: number;
  legacyEntries: number;
  readyLyricEntries: number;
  damagedLyricEntries: number;
  unresolvedLyricEntries: number;
}

export async function readActiveSnapshotCatalog(store: Pick<ContentStore, "withActiveReader">,
  inputLimits: SnapshotValidationLimits, signal?: AbortSignal) {
  const limits = captureSnapshotValidationLimits(inputLimits);
  return store.withActiveReader(async (plan, read) => {
    const candidate = await resumeSnapshot(plan, read, limits, signal);
    signal?.throwIfAborted();
    return { reference: { ...plan.reference }, entries: candidate.catalog() };
  }, signal);
}

export async function readActiveSnapshotItem(store: Pick<ContentStore, "withActiveReader">, expected: ContentReference,
  lyricId: string, inputLimits: SnapshotValidationLimits, signal?: AbortSignal) {
  const key = contentKey(expected), limits = captureSnapshotValidationLimits(inputLimits);
  return store.withActiveReader(async (plan, read) => {
    if (contentKey(plan.reference) !== key) throw new ContentError("stale", "Active snapshot changed since catalog selection");
    const candidate = await resumeSnapshot(plan, read, limits, signal);
    return candidate.readItem(lyricId, read, signal);
  }, signal);
}

export async function verifyActiveSnapshot(store: Pick<ContentStore, "withActiveReader">, expected: ContentReference,
  inputLimits: SnapshotValidationLimits, signal?: AbortSignal) {
  const key = contentKey(expected), limits = captureSnapshotValidationLimits(inputLimits);
  return store.withActiveReader(async (plan, read) => {
    if (contentKey(plan.reference) !== key) throw new ContentError("stale", "Active snapshot changed since verification selection");
    const observed = new Map<string, number>();
    const checkedRead: typeof read = async sha256 => {
      const bytes = await read(sha256);
      observed.set(sha256, bytes.length);
      return bytes;
    };
    const candidate = await resumeSnapshot(plan, checkedRead, limits, signal);
    await candidate.validate(plan, checkedRead, signal);
    signal?.throwIfAborted();
    if (observed.size !== plan.required.length || plan.required.some(object => observed.get(object.sha256) !== object.encodedBytes)) {
      throw new ContentError("integrity", "Complete verification did not read every required original object");
    }
    return {
      reference: { ...plan.reference }, verifiedItems: candidate.catalog().length, verifiedObjects: observed.size,
      verifiedEncodedBytes: [...observed.values()].reduce((total, size) => total + size, 0),
    };
  }, signal);
}

export async function inspectActiveSnapshotItems(store: Pick<ContentStore, "withActiveReader">, expected: ContentReference,
  inputLimits: SnapshotValidationLimits, signal?: AbortSignal) {
  const key = contentKey(expected), limits = captureSnapshotValidationLimits(inputLimits);
  return store.withActiveReader(async (plan, read) => {
    if (contentKey(plan.reference) !== key) throw new ContentError("stale", "Active snapshot changed since inspection selection");
    const candidate = await resumeSnapshot(plan, read, limits, signal);
    const items = await candidate.inspectItems(read, signal);
    signal?.throwIfAborted();
    return { reference: { ...plan.reference }, items };
  }, signal);
}

export async function evaluateActiveSnapshotReadiness(
  store: Pick<ContentStore, "snapshot" | "withActiveReader">,
  inputLimits: SnapshotValidationLimits,
  signal?: AbortSignal,
): Promise<ActiveSnapshotReadiness> {
  const limits = captureSnapshotValidationLimits(inputLimits);
  const current = await store.snapshot();
  signal?.throwIfAborted();
  if (!current.control.active) {
    return {
      status: "unprepared", reference: undefined, totalItems: 0, readyItems: 0,
      damagedItems: [], readyLyricIds: new Set(), repairable: false, requiresCompleteReplacement: false,
    };
  }
  try {
    return await store.withActiveReader(async (plan, read) => {
      try {
        const candidate = await resumeSnapshot(plan, read, limits, signal);
        const items = await candidate.inspectItems(read, signal);
        signal?.throwIfAborted();
        const readyLyricIds = new Set<string>();
        const damagedItems: SnapshotItemInspection[] = [];
        for (const item of items) {
          if (item.problem === null) readyLyricIds.add(item.lyricId);
          else damagedItems.push(item);
        }
        if (!damagedItems.length) {
          return {
            status: "ready", reference: { ...plan.reference }, totalItems: items.length,
            readyItems: readyLyricIds.size, damagedItems: [], readyLyricIds,
            repairable: false, requiresCompleteReplacement: false,
          };
        }
        const repairable = readyLyricIds.size > 0 && damagedItems.some(item => item.problem === "integrity");
        const requiresCompleteReplacement = readyLyricIds.size === 0 || damagedItems.some(item => item.problem !== "integrity");
        return {
          status: "degraded", reference: { ...plan.reference }, totalItems: items.length,
          readyItems: readyLyricIds.size, damagedItems, readyLyricIds,
          repairable, requiresCompleteReplacement,
        };
      } catch (reason) {
        signal?.throwIfAborted();
        if (reason instanceof ContentError || reason instanceof SnapshotConsumerError) {
          return {
            status: "unusable", reference: { ...plan.reference }, totalItems: 0, readyItems: 0,
            damagedItems: [], readyLyricIds: new Set(), repairable: false,
            requiresCompleteReplacement: true, error: reason.message,
          };
        }
        throw reason;
      }
    }, signal);
  } catch (reason) {
    signal?.throwIfAborted();
    if (reason instanceof ContentError && reason.code === "unprepared") {
      return {
        status: "unprepared", reference: undefined, totalItems: 0, readyItems: 0,
        damagedItems: [], readyLyricIds: new Set(), repairable: false, requiresCompleteReplacement: false,
      };
    }
    throw reason;
  }
}

export function evaluateListLyricReadiness(
  entries: ListSnapshot["entries"],
  readiness: ActiveSnapshotReadiness,
): ListLyricReadiness {
  let lyricEntries = 0, placeholderEntries = 0, legacyEntries = 0;
  let readyLyricEntries = 0, damagedLyricEntries = 0, unresolvedLyricEntries = 0;
  const damagedById = new Set(readiness.damagedItems.map(item => item.lyricId));
  const snapshotAvailable = readiness.status === "ready" || readiness.status === "degraded";
  for (const raw of entries) {
    const entry = typedEntry(raw);
    if (entry.kind === "placeholder") placeholderEntries += 1;
    else if (entry.kind === "legacyVideo") legacyEntries += 1;
    else {
      lyricEntries += 1;
      if (snapshotAvailable) {
        if (readiness.readyLyricIds.has(entry.lyricId)) readyLyricEntries += 1;
        else if (damagedById.has(entry.lyricId)) damagedLyricEntries += 1;
        else unresolvedLyricEntries += 1;
      }
    }
  }
  let status: ListLyricReadiness["status"];
  if (!lyricEntries) status = "no-lyrics";
  else if (!snapshotAvailable) status = "unprepared";
  else if (damagedLyricEntries > 0) status = "degraded";
  else if (unresolvedLyricEntries > 0) status = "unresolved";
  else status = "ready";
  return {
    status, lyricEntries, placeholderEntries, legacyEntries,
    readyLyricEntries, damagedLyricEntries, unresolvedLyricEntries,
  };
}
