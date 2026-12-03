/** A short confirmation shown after a successful write. Plain data, so any module can raise one. */
export type ToastMessage = {
  /** What happened, in the user's words: "Expense saved". */
  title: string;
  /** The specifics: amount, wallet, category. */
  detail?: string;
};

export const TOAST_EVENT = "ledgerly:toast";

export function showToast(message: ToastMessage): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ToastMessage>(TOAST_EVENT, { detail: message }));
}
