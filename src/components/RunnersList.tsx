import { useCallback, useEffect, useState } from 'react';
import { PendingMachine, RunnerInfo, RunnersRead } from '../types';

// How often the list is read again: the online count stays current.
export const RUNNERS_POLL_MS = 30_000;
// How often while the Machines page is shown, so a machine that
// runs agentbus join shows up while the person waits to approve it.
export const RUNNERS_PAGE_POLL_MS = 3_000;

// What useRunners holds: undefined before the first read, null when the
// service has no such route, else the list; the machines waiting for
// approval; the last read's error; and a read now, after a decision.
export interface RunnersState {
  runners: RunnerInfo[] | null | undefined;
  error: string | null;
  pending?: PendingMachine[];
  reload?: () => void;
  // patch puts one runner's row, read again (GET /api/v0/runners/{id}), in
  // place of its row; a runner not listed yet is added.
  patch?: (row: RunnerInfo) => void;
}

// useRunners reads the runners, and again every RUNNERS_POLL_MS (or every
// fast ms when given). No load (a source without the route) reads nothing.
// A load may answer the runners alone, or with the machines waiting.
export function useRunners(load?: () => Promise<RunnerInfo[] | RunnersRead | null>, fast?: number): RunnersState {
  const [runners, setRunners] = useState<RunnerInfo[] | null | undefined>(load ? undefined : null);
  const [pending, setPending] = useState<PendingMachine[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  const patch = useCallback((row: RunnerInfo) => setRunners((cur) => patchRunner(cur, row)), []);

  useEffect(() => {
    if (!load) {
      setRunners(null);
      return;
    }
    let live = true;
    const read = () =>
      load().then(
        (got) => {
          if (!live) return;
          if (got === null || Array.isArray(got)) {
            setRunners(got);
            setPending([]);
          } else {
            setRunners(got.runners);
            setPending(got.pending);
          }
          setError(null);
        },
        (e: unknown) => {
          if (live) setError(e instanceof Error ? e.message : String(e));
        }
      );
    read();
    const timer = setInterval(read, fast ?? RUNNERS_POLL_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [load, fast, tick]);
  return { runners, error, pending, reload, patch };
}

// patchRunner puts row in place of its runner's row in list. A row of an
// older generation (a read that came back late) is an older report, so the
// list stays as it is.
export function patchRunner<L extends RunnerInfo[] | null | undefined>(list: L, row: RunnerInfo): L | RunnerInfo[] {
  if (!list) return list;
  const i = list.findIndex((r) => r.id === row.id);
  if (i < 0) return [...list, row];
  const old = list[i];
  if (old.generation !== undefined && row.generation !== undefined && row.generation < old.generation) return list;
  const next = list.slice();
  next[i] = row;
  return next;
}
