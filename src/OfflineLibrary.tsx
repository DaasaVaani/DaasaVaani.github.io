import { useEffect, useState } from "react";
import type messages from "../shared/generated/web/ui.json";
import type { OfflineSnapshotController, OfflineSnapshotState } from "./offline-controller";
import styles from "./App.module.css";

type Labels = typeof messages.en;

export interface OfflineLibraryActions {
  prepareSizeBytes?: number;
  onPrepare?: () => void;
  onResume?: () => void;
  onRepair?: () => void;
}

export function OfflineLibrary({
  controller,
  labels,
  actions,
}: {
  controller: OfflineSnapshotController;
  labels: Labels;
  actions?: OfflineLibraryActions;
}) {
  const [state, setState] = useState<OfflineSnapshotState>(() => controller.state());
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    const unsubscribe = controller.subscribe(next => {
      setState(next);
      if (next.phase === "unprepared") setConfirmRemove(false);
    });
    void controller.refresh().catch(() => {});
    return unsubscribe;
  }, [controller]);

  const readiness = state.readiness;
  const busy = state.phase === "checking" || state.phase === "downloading" ||
    state.phase === "activating" || state.phase === "repairing" || state.phase === "removing";

  return <section aria-label="Offline library">
    <h2>Offline library</h2>
    {state.phase === "checking" && <p role="status">{labels.loading}</p>}
    {state.phase === "unprepared" && <p role="status">
      {actions?.onPrepare
        ? `Offline library is not prepared.${actions.prepareSizeBytes !== undefined ? ` Download size: ${actions.prepareSizeBytes} bytes.` : ""}`
        : labels.appShellNotice}
    </p>}
    {state.phase === "downloading" && <div role="status">
      <p>
        Downloading offline library
        {state.progress ? `: ${state.progress.verifiedEncodedBytes} / ${state.progress.totalEncodedBytes} bytes (${state.progress.completedArtifacts}/${state.progress.totalArtifacts})` : "…"}
      </p>
      {state.progress && state.progress.totalEncodedBytes > 0 && (
        <progress value={state.progress.verifiedEncodedBytes} max={state.progress.totalEncodedBytes} />
      )}
      <button type="button" className={styles.secondary} onClick={() => controller.cancel()}>
        {labels.cancel}
      </button>
    </div>}
    {state.phase === "paused" && <div role="status">
      <p>Offline download paused. Retained verified progress can be resumed.</p>
      {actions?.onResume && (
        <button type="button" onClick={actions.onResume}>Resume download</button>
      )}
    </div>}
    {state.phase === "activating" && <p role="status">Validating complete offline snapshot…</p>}
    {state.phase === "repairing" && <p role="status">Repairing damaged offline items…</p>}
    {state.phase === "removing" && <p role="status">Removing offline library…</p>}
    {state.phase === "ready" && readiness && <p role="status">
      Offline library ready: {readiness.readyItems} / {readiness.totalItems} items verified (sequence {readiness.reference?.sequence}).
    </p>}
    {state.phase === "degraded" && readiness && <div className={styles.error} role="alert">
      <p>
        Offline library degraded: {readiness.readyItems} / {readiness.totalItems} items ready, {readiness.damagedItems.length} damaged.
      </p>
      {readiness.repairable && actions?.onRepair && (
        <button type="button" onClick={actions.onRepair}>Repair damaged items</button>
      )}
      {readiness.requiresCompleteReplacement && actions?.onPrepare && (
        <button type="button" onClick={actions.onPrepare}>Replace offline library</button>
      )}
    </div>}
    {state.phase === "unusable" && <div className={styles.error} role="alert">
      <p>Offline library is unusable and requires complete replacement.{state.error ? ` (${state.error})` : ""}</p>
      {actions?.onPrepare && (
        <button type="button" onClick={actions.onPrepare}>Replace offline library</button>
      )}
    </div>}
    {state.phase === "error" && <div className={styles.error} role="alert">
      <p>{labels.error}{state.error ? `: ${state.error}` : ""}</p>
      <button type="button" onClick={() => void controller.refresh().catch(() => {})}>{labels.retry}</button>
    </div>}

    {!busy && state.phase === "unprepared" && actions?.onPrepare && (
      <button type="button" onClick={actions.onPrepare}>{labels.prepareLibrary}</button>
    )}

    {!busy && (state.phase === "ready" || state.phase === "degraded" || state.phase === "unusable") && (
      confirmRemove ? <div role="group" aria-label="Confirm offline removal">
        <p className={styles.muted}>Remove offline library? Personal favorites, lists, history, and preferences stay on this device.</p>
        <button type="button" onClick={() => void controller.remove().catch(() => {})}>Confirm remove offline content</button>
        <button type="button" className={styles.secondary} onClick={() => setConfirmRemove(false)}>{labels.cancel}</button>
      </div> : (
        <button type="button" className={styles.secondary} onClick={() => setConfirmRemove(true)}>
          Remove offline content
        </button>
      )
    )}
  </section>;
}
