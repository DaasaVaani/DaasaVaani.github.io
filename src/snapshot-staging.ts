import { ContentError, assertContentPlan, contentKey } from "../shared/tools/content-state.mjs";
import type { ContentPlan, ContentReference, ExpectedContent } from "../shared/types/content";
import type { ContentStore, ContentWriteScope } from "./content-store";
import {
  captureSnapshotAttemptOptions, fetchSnapshotWithRetries, SnapshotAttemptBudget,
  type SnapshotAttemptOptions,
} from "./snapshot-attempts";
import { captureSnapshotHttpRequest, SnapshotHttpError } from "./snapshot-http";
import { captureSnapshotTransferLimits, captureSnapshotValidationLimits, resumeSnapshot } from "./snapshot-validation";
import type {
  SnapshotCandidate, SnapshotTransferLimits, SnapshotTransferPlan, SnapshotValidationLimits,
} from "./snapshot-validation";

export interface SnapshotTransferProgress {
  completedArtifacts: number;
  totalArtifacts: number;
  verifiedEncodedBytes: number;
  totalEncodedBytes: number;
  attempts: number;
  reservedEncodedBytes: number;
}
export interface SnapshotStagingOptions {
  publicationBaseUrl: string;
  transferLimits: SnapshotTransferLimits;
  attemptOptions: SnapshotAttemptOptions;
  concurrency?: number;
  onProgress?: (progress: SnapshotTransferProgress) => void;
}
export interface SnapshotStagingResult {
  transfer: SnapshotTransferPlan;
  fetchedArtifacts: number;
  attempts: number;
  reservedEncodedBytes: number;
}
function samePlan(left: ContentPlan, right: ContentPlan) {
  const required = new Map(left.required.map(object => [object.sha256, object.encodedBytes]));
  return left.reference.sequence === right.reference.sequence &&
    left.reference.manifestSha256 === right.reference.manifestSha256 &&
    left.required.length === right.required.length &&
    right.required.every(object => required.get(object.sha256) === object.encodedBytes);
}
function publicationBase(value: string) {
  let url: URL;
  try { url = new URL(value); }
  catch (cause) { throw new SnapshotHttpError("invalid", "Invalid snapshot publication base URL", undefined, undefined, { cause }); }
  if (typeof value !== "string" || url.protocol !== "https:" || url.username || url.password ||
      url.href.includes("?") || url.href.includes("#") || !url.pathname.endsWith("/")) {
    throw new ContentError("invalid", "An explicit HTTPS publication directory without credentials, query or fragment is required");
  }
  return url;
}

function captureStagingInputs(input: SnapshotStagingOptions, budget: SnapshotAttemptBudget, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const allowedKeys = new Set(["attemptOptions", "publicationBaseUrl", "transferLimits", "concurrency", "onProgress"]);
  const keys = input ? Object.keys(input) : [];
  if (!input || !keys.includes("attemptOptions") || !keys.includes("publicationBaseUrl") || !keys.includes("transferLimits") ||
      keys.some(key => !allowedKeys.has(key)) || !(budget instanceof SnapshotAttemptBudget)) {
    throw new ContentError("invalid", "Explicit staging options and a shared attempt budget are required");
  }
  const concurrency = input.concurrency ?? 1;
  if (!Number.isSafeInteger(concurrency) || concurrency < 1 || concurrency > 16) {
    throw new ContentError("invalid", "Transfer concurrency must be a safe integer between 1 and 16");
  }
  if (input.onProgress !== undefined && typeof input.onProgress !== "function") {
    throw new ContentError("invalid", "Transfer progress callback must be a function");
  }
  const base = publicationBase(input.publicationBaseUrl);
  const attemptOptions = captureSnapshotAttemptOptions(input.attemptOptions);
  const transferLimits = captureSnapshotTransferLimits(input.transferLimits);
  return { base, attemptOptions, transferLimits, concurrency, onProgress: input.onProgress };
}
function captureStagingCandidate(candidate: SnapshotCandidate) {
  const plan = candidate.plan(), metadata = candidate.metadataObjects();
  assertContentPlan(plan);
  return { candidate, plan, metadata };
}
async function stageUnderWriter(store: Pick<ContentStore, "snapshot">, writer: ContentWriteScope,
  admitted: ReturnType<typeof captureStagingCandidate>, inputs: ReturnType<typeof captureStagingInputs>,
  budget: SnapshotAttemptBudget, signal?: AbortSignal): Promise<SnapshotStagingResult> {
    const { candidate, plan, metadata } = admitted;
    const { base, attemptOptions, transferLimits, concurrency, onProgress } = inputs;
    const before = await store.snapshot();
    if (before.control.target) {
      const target = before.control.target.reference;
      const retained = before.snapshots.find(value => value.reference.sequence === target.sequence &&
        value.reference.manifestSha256 === target.manifestSha256);
      if (!retained || !samePlan(retained, plan)) {
        throw new ContentError("target", "Staging cannot replace a different retained snapshot target");
      }
    } else await writer.begin(plan);
    const present = new Set(before.objects.map(object => object.sha256)), verified = new Set<string>();
    for (const object of plan.required) {
      signal?.throwIfAborted();
      if (present.has(object.sha256)) {
        await writer.readObject(object.sha256);
        verified.add(object.sha256);
      }
    }
    for (const object of metadata) {
      signal?.throwIfAborted();
      if (!verified.has(object.sha256)) {
        await writer.putObject(object.sha256, object.bytes);
        await writer.readObject(object.sha256);
        verified.add(object.sha256);
      }
    }
    const transfer = candidate.transferPlan([...verified], transferLimits);
    const requests = transfer.artifacts.map(artifact => {
      const url = new URL(artifact.path, base);
      if (url.origin !== base.origin || !url.href.startsWith(base.href) || url.href.includes("?") || url.href.includes("#")) {
        throw new ContentError("invalid", "Selected artifact escaped the explicit publication directory");
      }
      return captureSnapshotHttpRequest({ url: url.href, sha256: artifact.sha256,
        encodedBytes: artifact.encodedBytes }, attemptOptions.httpLimits).artifact;
    });
    if (transfer.plan.transferEncodedBytes > budget.snapshot().remainingEncodedBytes ||
        transfer.artifacts.some(artifact => artifact.encodedBytes > attemptOptions.maxAttemptEncodedBytes)) {
      throw new ContentError("capacity", "The complete selected transfer cannot fit the remaining attempt reservations");
    }
    await writer.phase("downloading");
    let attempts = 0, reservedEncodedBytes = 0, completedArtifacts = 0, verifiedEncodedBytes = 0;
    const totalArtifacts = transfer.artifacts.length, totalEncodedBytes = transfer.plan.transferEncodedBytes;
    onProgress?.({ completedArtifacts: 0, totalArtifacts, verifiedEncodedBytes: 0, totalEncodedBytes, attempts: 0, reservedEncodedBytes: 0 });
    const workerAbort = new AbortController();
    const abortListener = () => workerAbort.abort(signal?.reason);
    signal?.addEventListener("abort", abortListener, { once: true });
    let nextIndex = 0;
    let commitChain = Promise.resolve();
    const enqueueCommit = (task: () => Promise<void>) => {
      const next = commitChain.then(task, task);
      commitChain = next.catch(() => {});
      return next;
    };
    try {
      const workerCount = Math.min(concurrency, requests.length);
      await Promise.all(Array.from({ length: workerCount }, async () => {
        for (;;) {
          const index = nextIndex++;
          if (index >= transfer.artifacts.length) return;
          workerAbort.signal.throwIfAborted();
          const artifact = transfer.artifacts[index]!, request = requests[index];
          if (!request) throw new ContentError("invalid", "Selected artifact has no captured HTTP identity");
          const result = await fetchSnapshotWithRetries(request, attemptOptions, workerAbort.signal, budget);
          workerAbort.signal.throwIfAborted();
          let members: Awaited<ReturnType<SnapshotCandidate["admitBundle"]>> | undefined;
          if (artifact.kind !== "object") {
            members = await candidate.admitBundle(artifact.sha256, result.bytes, {
              maxBundleMembers: transferLimits.maxBundleMembers, maxBundleEncodedBytes: transferLimits.maxBundleEncodedBytes,
            }, workerAbort.signal);
          }
          await enqueueCommit(async () => {
            workerAbort.signal.throwIfAborted();
            if (artifact.kind === "object") {
              await writer.putObject(artifact.sha256, result.bytes);
              verified.add(artifact.sha256);
            } else if (members) {
              for (const member of members) {
                workerAbort.signal.throwIfAborted();
                if (!verified.has(member.sha256)) {
                  await writer.putObject(member.sha256, member.bytes);
                  verified.add(member.sha256);
                }
              }
            }
            attempts += result.attempts;
            reservedEncodedBytes += result.reservedEncodedBytes;
            completedArtifacts += 1;
            verifiedEncodedBytes += artifact.encodedBytes;
            onProgress?.({
              completedArtifacts, totalArtifacts, verifiedEncodedBytes,
              totalEncodedBytes, attempts, reservedEncodedBytes,
            });
          });
        }
      }));
    } catch (reason) {
      workerAbort.abort(reason);
      throw reason;
    } finally {
      signal?.removeEventListener("abort", abortListener);
    }
    signal?.throwIfAborted();
    await writer.phase("paused");
    return { transfer, fetchedArtifacts: transfer.artifacts.length, attempts, reservedEncodedBytes };
}
export async function stageSnapshotTransfer(store: Pick<ContentStore, "snapshot" | "withWriter">,
  expected: ExpectedContent, candidate: SnapshotCandidate,
  input: SnapshotStagingOptions, budget: SnapshotAttemptBudget, signal?: AbortSignal): Promise<SnapshotStagingResult> {
  const inputs = captureStagingInputs(input, budget, signal);
  const admitted = captureStagingCandidate(candidate);
  return store.withWriter(expected, writer => stageUnderWriter(store, writer, admitted, inputs, budget, signal), signal);
}
export async function resumeSnapshotTransfer(store: Pick<ContentStore, "snapshot" | "withWriter">,
  expected: ExpectedContent, validationLimits: SnapshotValidationLimits,
  input: SnapshotStagingOptions, budget: SnapshotAttemptBudget, signal?: AbortSignal):
  Promise<{ candidate: SnapshotCandidate; staged: SnapshotStagingResult }> {
  const inputs = captureStagingInputs(input, budget, signal);
  const limits = captureSnapshotValidationLimits(validationLimits);
  return store.withWriter(expected, async writer => {
    const before = await store.snapshot(), reference = before.control.target?.reference;
    const target = reference && before.snapshots.find(plan => plan.reference.sequence === reference.sequence &&
      plan.reference.manifestSha256 === reference.manifestSha256);
    if (!target) throw new ContentError("target", "Explicit transfer resume requires a retained snapshot target");
    const candidate = await resumeSnapshot(target, writer.readObject, limits, signal);
    const admitted = captureStagingCandidate(candidate);
    const staged = await stageUnderWriter(store, writer, admitted, inputs, budget, signal);
    return { candidate, staged };
  }, signal);
}

export async function prepareAndActivateSnapshot(
  store: Pick<ContentStore, "snapshot" | "withWriter">,
  expected: ExpectedContent,
  candidate: SnapshotCandidate,
  validationLimits: SnapshotValidationLimits,
  input: SnapshotStagingOptions,
  budget: SnapshotAttemptBudget,
  signal?: AbortSignal,
): Promise<{ staged: SnapshotStagingResult; collected: { removed: ContentReference[]; deferred: ContentReference[] } }> {
  const inputs = captureStagingInputs(input, budget, signal);
  const limits = captureSnapshotValidationLimits(validationLimits);
  const admitted = captureStagingCandidate(candidate);
  return store.withWriter(expected, async writer => {
    const staged = await stageUnderWriter(store, writer, admitted, inputs, budget, signal);
    await writer.activate(async (plan, read) => {
      const resumed = await resumeSnapshot(plan, read, limits, signal);
      await resumed.validate(plan, read, signal);
    });
    const collected = await writer.collect();
    return { staged, collected };
  }, signal);
}

export async function removeOfflineSnapshot(
  store: Pick<ContentStore, "withWriter">,
  expected: ExpectedContent,
  signal?: AbortSignal,
) {
  return store.withWriter(expected, async writer => {
    await writer.remove();
    return writer.collect();
  }, signal);
}

export interface SnapshotRepairResult {
  reference: ContentReference;
  repairedObjects: number;
  attempts: number;
  reservedEncodedBytes: number;
}

export async function repairActiveSnapshotItems(
  store: Pick<ContentStore, "snapshot" | "withActiveReader" | "withWriter">,
  expectedReference: ContentReference,
  expectedWriter: ExpectedContent,
  validationLimits: SnapshotValidationLimits,
  input: SnapshotStagingOptions,
  budget: SnapshotAttemptBudget,
  signal?: AbortSignal,
): Promise<SnapshotRepairResult> {
  const inputs = captureStagingInputs(input, budget, signal);
  const limits = captureSnapshotValidationLimits(validationLimits);
  const expectedKey = contentKey(expectedReference);
  const { plan, candidate, verified } = await store.withActiveReader(async (activePlan, read) => {
    if (contentKey(activePlan.reference) !== expectedKey) {
      throw new ContentError("stale", "Active snapshot changed since repair selection");
    }
    const candidate = await resumeSnapshot(activePlan, read, limits, signal);
    const verified: string[] = [];
    for (const object of activePlan.required) {
      signal?.throwIfAborted();
      try {
        await read(object.sha256);
        verified.push(object.sha256);
      } catch (reason) {
        signal?.throwIfAborted();
        if (!(reason instanceof ContentError && reason.code === "integrity")) throw reason;
      }
    }
    return { plan: activePlan, candidate, verified };
  }, signal);
  if (verified.length === plan.required.length) {
    return { reference: { ...plan.reference }, repairedObjects: 0, attempts: 0, reservedEncodedBytes: 0 };
  }
  const { base, attemptOptions, transferLimits } = inputs;
  const transfer = candidate.transferPlan(verified, transferLimits);
  const requests = transfer.artifacts.map(artifact => {
    const url = new URL(artifact.path, base);
    if (url.origin !== base.origin || !url.href.startsWith(base.href) || url.href.includes("?") || url.href.includes("#")) {
      throw new ContentError("invalid", "Selected artifact escaped the explicit publication directory");
    }
    return captureSnapshotHttpRequest({
      url: url.href, sha256: artifact.sha256, encodedBytes: artifact.encodedBytes,
    }, attemptOptions.httpLimits).artifact;
  });
  if (transfer.plan.transferEncodedBytes > budget.snapshot().remainingEncodedBytes ||
      transfer.artifacts.some(artifact => artifact.encodedBytes > attemptOptions.maxAttemptEncodedBytes)) {
    throw new ContentError("capacity", "The complete selected repair cannot fit the remaining attempt reservations");
  }
  const verifiedSet = new Set(verified);
  const requiredSet = new Set(plan.required.map(object => object.sha256));
  return store.withWriter(expectedWriter, async writer => {
    const before = await store.snapshot();
    if (!before.control.active || contentKey(before.control.active) !== expectedKey) {
      throw new ContentError("stale", "Active snapshot changed before repair commit");
    }
    let attempts = 0, reservedEncodedBytes = 0, repairedObjects = 0;
    for (const [index, artifact] of transfer.artifacts.entries()) {
      signal?.throwIfAborted();
      const request = requests[index];
      if (!request) throw new ContentError("invalid", "Selected artifact has no captured HTTP identity");
      const result = await fetchSnapshotWithRetries(request, attemptOptions, signal, budget);
      attempts += result.attempts;
      reservedEncodedBytes += result.reservedEncodedBytes;
      signal?.throwIfAborted();
      if (artifact.kind === "object") {
        if (requiredSet.has(artifact.sha256) && !verifiedSet.has(artifact.sha256)) {
          await writer.repairObject(artifact.sha256, result.bytes);
          verifiedSet.add(artifact.sha256);
          repairedObjects += 1;
        }
      } else {
        const members = await candidate.admitBundle(artifact.sha256, result.bytes, {
          maxBundleMembers: transferLimits.maxBundleMembers, maxBundleEncodedBytes: transferLimits.maxBundleEncodedBytes,
        }, signal);
        for (const member of members) {
          signal?.throwIfAborted();
          if (requiredSet.has(member.sha256) && !verifiedSet.has(member.sha256)) {
            await writer.repairObject(member.sha256, member.bytes);
            verifiedSet.add(member.sha256);
            repairedObjects += 1;
          }
        }
      }
    }
    return { reference: { ...plan.reference }, repairedObjects, attempts, reservedEncodedBytes };
  }, signal);
}
