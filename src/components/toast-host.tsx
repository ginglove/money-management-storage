"use client";

import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { TOAST_EVENT, type ToastMessage } from "@/lib/toast";

const VISIBLE_MS = 3800;

/**
 * Shows the latest confirmation as a glass toast. The live region is always mounted, so screen readers announce
 * a message when it appears. A new message replaces the old one and restarts the timer.
 */
export function ToastHost() {
  const [toast, setToast] = useState<(ToastMessage & { id: number }) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    const onToast = (e: Event) => {
      const message = (e as CustomEvent<ToastMessage>).detail;
      if (timer.current) clearTimeout(timer.current);
      setToast({ ...message, id: ++seq.current });
      timer.current = setTimeout(() => setToast(null), VISIBLE_MS);
    };
    window.addEventListener(TOAST_EVENT, onToast);
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function dismiss() {
    if (timer.current) clearTimeout(timer.current);
    setToast(null);
  }

  return (
    // Under the floating top bar on phones, top right on desktop. Above dialogs (z-50) and pickers (z-70).
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 top-[calc(env(safe-area-inset-top)+5rem)] z-[90] flex justify-center lg:inset-x-auto lg:top-6 lg:right-6 lg:block lg:w-[380px]"
    >
      {toast && (
        <div
          key={toast.id}
          className="glass-menu toast-enter pointer-events-auto relative flex w-full max-w-[420px] items-center gap-3 overflow-hidden rounded-[22px] py-2.5 pr-1.5 pl-3"
        >
          <span className="toast-badge grid h-9 w-9 shrink-0 place-items-center rounded-full text-white" aria-hidden="true">
            <Check className="h-[18px] w-[18px]" strokeWidth={3} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-bold text-ink">{toast.title}</p>
            {toast.detail && <p className="line-clamp-2 text-[13px] leading-snug font-semibold text-muted">{toast.detail}</p>}
          </div>
          <button type="button" onClick={dismiss} aria-label="Dismiss" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:text-ink">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="toast-timer" style={{ animationDuration: `${VISIBLE_MS}ms` }} aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
