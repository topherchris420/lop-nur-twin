import { useTwinStore } from "@/lib/store";
import { cn } from "@/lib/utils";

/**
 * The way out of a past date. Whatever shows a date shows this beside it,
 * because the airfield is mostly outlines there and the timeline that explains
 * them may be folded away.
 *
 * It goes as soon as it is used, so focus moves to `returnFocusTo`.
 */
export function BackToPresent({
  returnFocusTo,
  className,
}: {
  returnFocusTo: string;
  className?: string;
}) {
  const past = useTwinStore((s) => s.snapshotDate !== null);
  const setSnapshotDate = useTwinStore((s) => s.setSnapshotDate);
  if (!past) return null;
  return (
    <button
      type="button"
      className={cn(
        "border-primary/50 text-foreground hover:bg-accent focus-visible:outline-primary pointer-events-auto rounded border px-2 py-0.5 text-[10px] whitespace-nowrap focus-visible:outline-2",
        className,
      )}
      onClick={() => {
        setSnapshotDate(null);
        document.getElementById(returnFocusTo)?.focus();
      }}
    >
      Back to the present
    </button>
  );
}
