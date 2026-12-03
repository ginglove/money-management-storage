"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";

export type SheetOption = {
  value: string;
  label: string;
  leading?: ReactNode;
  /** Secondary text on the right, such as a wallet balance. */
  hint?: string;
  disabled?: boolean;
};

/** Anchored popover geometry for wide screens. null means a bottom sheet (phones). */
type Pos = { left: number; width: number; maxHeight: number; top?: number; bottom?: number };

const WIDE = "(min-width: 640px)";
const EDGE = 12;

/**
 * Glass listbox that replaces the native select picker. The native iOS and Android pickers are drawn by
 * the OS (a dark system sheet) and cannot be styled, so every choice list in the app opens this instead:
 * a clear acrylic bottom sheet on phones, an anchored popover from 640px up.
 */
export function OptionSheet({
  open,
  onClose,
  onSelect,
  anchorRef,
  listId,
  title,
  options,
  value,
}: {
  /** id of the listbox, so the trigger can point at it with aria-controls. */
  listId: string;
  open: boolean;
  onClose: () => void;
  onSelect: (value: string) => void;
  anchorRef: RefObject<HTMLElement | null>;
  title: string;
  options: SheetOption[];
  value: string;
}) {
  const uid = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Pos | null>(null);
  const [active, setActive] = useState(0);

  // Choose sheet or popover before the first paint, so there is no flash in the wrong place.
  useLayoutEffect(() => {
    if (!open) return;
    const anchor = anchorRef.current;
    if (!window.matchMedia(WIDE).matches || !anchor) {
      setPos(null);
      return;
    }
    const r = anchor.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - EDGE;
    const above = r.top - EDGE;
    const up = below < 240 && above > below;
    const width = Math.max(r.width, 220);
    setPos({
      left: Math.max(EDGE, Math.min(r.left, window.innerWidth - width - EDGE)),
      width,
      maxHeight: Math.min(360, up ? above : below),
      ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
    });
  }, [open, anchorRef]);

  // Start on the current choice and put keyboard focus in the list.
  useEffect(() => {
    if (!open) return;
    const at = options.findIndex((o) => o.value === value);
    setActive(at >= 0 ? at : Math.max(0, options.findIndex((o) => !o.disabled)));
    listRef.current?.focus({ preventScroll: true });
    // Only when it opens: a changing options array must not reset the highlighted row mid-use.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    document.getElementById(`${uid}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, uid]);

  // Escape closes only the list, not a dialog underneath it: handled in the capture phase.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      e.preventDefault();
      onClose();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [open, onClose]);

  // A popover is fixed to the viewport, so a scroll or resize elsewhere would leave it floating: close it.
  useEffect(() => {
    if (!open || !pos) return;
    const onMove = (e: Event) => {
      if (e.target instanceof Node && panelRef.current?.contains(e.target)) return;
      onClose();
    };
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open, pos, onClose]);

  // The page behind a phone sheet must not scroll.
  const sheet = open && pos === null;
  useEffect(() => {
    if (!sheet) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [sheet]);

  if (!open || typeof document === "undefined") return null;

  function step(from: number, dir: 1 | -1) {
    for (let i = from + dir; i >= 0 && i < options.length; i += dir) {
      if (!options[i].disabled) return i;
    }
    return from;
  }

  function onKeyDown(e: KeyboardEvent<HTMLUListElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => step(a, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => step(a, -1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(step(-1, 1));
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(step(options.length, -1));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const o = options[active];
      if (o && !o.disabled) onSelect(o.value);
    } else if (e.key === "Tab") {
      onClose();
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[70]">
      {/* Dimmed, softly blurred scrim: the glass sits over the page instead of replacing it. */}
      <button type="button" aria-label="Close list" tabIndex={-1} onClick={onClose} className={`absolute inset-0 ${pos ? "" : "bg-[rgb(10_18_40/0.28)] backdrop-blur-[5px]"}`} />
      <div
        ref={panelRef}
        className={
          pos
            ? "glass-menu fixed flex flex-col rounded-[22px] p-1.5"
            : "glass-menu fixed inset-x-2.5 bottom-[max(0.625rem,env(safe-area-inset-bottom))] flex max-h-[72dvh] flex-col rounded-[28px] p-2"
        }
        style={pos ? { left: pos.left, width: pos.width, maxHeight: pos.maxHeight, top: pos.top, bottom: pos.bottom } : undefined}
      >
        {!pos && (
          <div className="px-3 pt-1 pb-2">
            <div aria-hidden="true" className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-[rgb(51_65_85/0.35)]" />
            <p className="display-num text-base font-bold text-ink">{title}</p>
          </div>
        )}
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-label={title}
          aria-activedescendant={`${uid}-${active}`}
          onKeyDown={onKeyDown}
          className="grid min-h-0 gap-0.5 overflow-y-auto overscroll-contain p-0.5 outline-none"
        >
          {options.map((o, i) => (
            <li
              key={o.value || `__empty-${i}`}
              id={`${uid}-${i}`}
              role="option"
              aria-selected={o.value === value}
              aria-disabled={o.disabled || undefined}
              data-active={i === active || undefined}
              onMouseMove={() => !o.disabled && i !== active && setActive(i)}
              onClick={() => !o.disabled && onSelect(o.value)}
              className="glass-option flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-3.5 text-[15px] font-semibold"
            >
              {o.leading}
              <span className="min-w-0 flex-1 truncate">{o.label}</span>
              {o.hint && <span className="shrink-0 text-[13px] font-semibold opacity-70">{o.hint}</span>}
              {o.value === value && <Check className="h-[18px] w-[18px] shrink-0" strokeWidth={2.6} aria-hidden="true" />}
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body,
  );
}
