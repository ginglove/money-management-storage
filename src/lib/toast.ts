/** A short confirmation shown after a successful write. Plain data, so any module can raise one. */
export type ToastMessage = {
  /** What happened, in the user's words: "Expense saved". */
  title: string;
  /** The specifics: amount, wallet, category. */
  detail?: string;
  /** "success" confirms something done (default); "reminder" asks the user to act. */
  tone?: "success" | "reminder";
  /** A link shown in the toast, for a message the user may want to act on ("View"). */
  action?: { label: string; href: string };
  /** How long it stays, in ms. Defaults to a few seconds; reminders ask for longer. */
  durationMs?: number;
};

export const TOAST_EVENT = "ledgerly:toast";

export function showToast(message: ToastMessage): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ToastMessage>(TOAST_EVENT, { detail: message }));
}
