import { ArrowUpRight, CirclePlay } from "lucide-react";
import { EXTERNAL_LINK_PROPS } from "@/lib/safeUrl";
import { cn } from "@/lib/utils";

/** Keep the current world open. The film and its poster load only on the film page. */
export function SleeveFilmLink({
  onOpen,
  className,
}: {
  onOpen?: () => void;
  className?: string;
}) {
  return (
    <a
      href="/film/sleeve/"
      {...EXTERNAL_LINK_PROPS}
      onClick={onOpen}
      onAuxClick={onOpen}
      className={cn(
        "inline-flex min-h-10 items-center gap-2 rounded-md text-amber-100 hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-amber-200",
        className,
      )}
    >
      <CirclePlay size={17} aria-hidden="true" />
      <span className="font-serif text-base italic">What the Sleeve Heard</span>
      <span className="font-mono text-[10px] tracking-wide text-amber-200 uppercase">
        Film · 0:44
      </span>
      <ArrowUpRight size={14} aria-hidden="true" />
      <span className="sr-only">Opens in a new tab</span>
    </a>
  );
}
