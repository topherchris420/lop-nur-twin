import { useSyncExternalStore } from "react";

/**
 * A phone, upright or on its side, as `styles.css` lays one out. A narrow or
 * zoomed desktop window counts: the panels crowd it just as much.
 */
const PHONE_SCREEN =
  "(max-width: 639px), (max-height: 420px) and (orientation: landscape)";

const phoneList = (): MediaQueryList | undefined =>
  typeof window === "undefined" ? undefined : window.matchMedia?.(PHONE_SCREEN);

export function isPhoneScreen(): boolean {
  return phoneList()?.matches === true;
}

function onPhoneScreenChange(notify: () => void): () => void {
  const list = phoneList();
  list?.addEventListener("change", notify);
  return () => list?.removeEventListener("change", notify);
}

/** Follows the screen, so turning a phone or resizing a window is answered. */
export function usePhoneScreen(): boolean {
  return useSyncExternalStore(onPhoneScreenChange, isPhoneScreen, () => false);
}

/**
 * Whether the twin's panels start folded. Open, they cover half a phone's view
 * of the airfield. A link that carries a date still opens the timeline, which
 * is what it was sent to show.
 */
export function startsFolded(
  phone: boolean,
  link: { snapshotDate: string | null; comparisonDate: string | null },
): boolean {
  return phone && link.snapshotDate === null && link.comparisonDate === null;
}
