import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";

/**
 * Brings an element to the middle of the screen when its id is named: a claim
 * opened from a link lands on its row, not at the top of a long table.
 *
 * A navigation that changes the page ends with the router returning it to the
 * top, after this effect has run, so the scroll is made again once the router
 * says it has finished. Visitors who ask for less motion get a jump.
 */
export function useArriveAt(elementId: string | undefined): void {
  const router = useRouter();
  useEffect(() => {
    if (elementId === undefined) return;
    const arrive = () => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document
        .getElementById(elementId)
        ?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    };
    arrive();
    const stop = router.subscribe("onRendered", () => {
      stop();
      arrive();
    });
    return stop;
  }, [elementId, router]);
}
