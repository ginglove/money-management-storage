"use client";

import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "./client-api";
import { showToast, type ToastMessage } from "./toast";

/** Fired after any write so that every mounted view re-fetches its data. */
export const DATA_CHANGED_EVENT = "ledgerly:data-changed";

/**
 * Call after a write succeeds. Pass a message to confirm it to the user with a toast:
 * every create, edit and delete should say what happened.
 */
export function notifyDataChanged(toast?: ToastMessage): void {
  window.dispatchEvent(new Event(DATA_CHANGED_EVENT));
  if (toast) showToast(toast);
}

/** Loads data with a loader function and reloads it whenever data changes. */
export function useLoader<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });

  useEffect(() => {
    let cancelled = false;
    load()
      .then((data) => {
        if (!cancelled) setState({ data, loading: false });
      })
      .catch((err: unknown) => {
        if (!cancelled) setState({ error: errorMessage(err), loading: false });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, ...deps]);

  useEffect(() => {
    const onChange = () => setVersion((v) => v + 1);
    window.addEventListener(DATA_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(DATA_CHANGED_EVENT, onChange);
  }, []);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true }));
    setVersion((v) => v + 1);
  }, []);

  return { ...state, reload };
}
