import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface GuideCardProps {
  /** Unique per page; the card is labelled by its heading `${id}-title`. */
  id: string;
  /** "Welcome", "Guide · step 2 of 4". */
  stepLabel: string;
  title: string;
  children: ReactNode;
  /** The step's buttons, styled by the world that owns them. */
  actions: ReactNode;
  /** Escape and the close button. */
  onClose: () => void;
  /** Changes whenever the step does; the card then re-announces itself. */
  stepKey: string;
  /** Take focus when first shown: true when the visitor asked for the guide. */
  takeFocusOnOpen?: boolean;
  /**
   * Hides the body and leaves the heading and actions, for a small screen where
   * the step's own panel needs the room. Pair it with `onToggleDetails`, which
   * adds a Details button so the text is never out of reach.
   */
  collapsed?: boolean;
  onToggleDetails?: () => void;
  /**
   * Lets the body scroll when `className` caps the card's height, so the
   * heading and actions stay in view. The body then takes keyboard focus too,
   * so it can be scrolled without a pointer.
   */
  scrollBody?: boolean;
  className?: string;
  /** Classes for the step label, body and close button, to match the world. */
  labelClassName?: string;
  bodyClassName?: string;
  closeClassName?: string;
}

/**
 * The card every first-visit guide is drawn in. It is a labelled region, not a
 * modal: the world behind it keeps working, and every step can be done by hand.
 *
 * - Escape inside the card closes the guide, and only the guide: it never
 *   reaches the world's own Escape (which would close what the guide opened).
 * - When the step changes, focus follows to the new heading if it was in the
 *   card (or nowhere), so a keyboard visitor is not left on a removed button.
 *   Focus elsewhere — a field the visitor is typing in — is left alone.
 * - The body is a polite live region, so each step is read once.
 */
export function GuideCard({
  id,
  stepLabel,
  title,
  children,
  actions,
  onClose,
  stepKey,
  takeFocusOnOpen = false,
  collapsed = false,
  onToggleDetails,
  scrollBody = false,
  className,
  labelClassName,
  bodyClassName,
  closeClassName,
}: GuideCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const card = cardRef.current;
    if (card === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      onCloseRef.current();
    };
    card.addEventListener("keydown", onKeyDown);
    return () => card.removeEventListener("keydown", onKeyDown);
  }, []);

  const opened = useRef(false);
  useEffect(() => {
    const first = !opened.current;
    opened.current = true;
    if (first && !takeFocusOnOpen) return;
    const active = document.activeElement;
    const lost = active === null || active === document.body;
    if (first || lost || cardRef.current?.contains(active)) headingRef.current?.focus();
    // The step is the only trigger; `takeFocusOnOpen` matters on the first run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKey]);

  return (
    <section
      ref={cardRef}
      aria-labelledby={`${id}-title`}
      data-guide={id}
      className={cn("pointer-events-auto", scrollBody && "flex flex-col", className)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className={cn(
              "font-mono text-[10px] tracking-[0.18em] uppercase opacity-70",
              labelClassName,
            )}
          >
            {stepLabel}
          </p>
          <h2
            id={`${id}-title`}
            ref={headingRef}
            tabIndex={-1}
            className="mt-1 text-base leading-snug font-semibold focus-visible:outline-none"
          >
            {title}
          </h2>
        </div>
        <button
          type="button"
          aria-label="Close the guide"
          title="Close the guide (Esc)"
          onClick={onClose}
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-md hover:bg-white/10 focus-visible:ring-2 focus-visible:outline-none max-sm:size-11",
            closeClassName,
          )}
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div
        id={`${id}-body`}
        aria-live="polite"
        hidden={collapsed}
        // A scrolling region must be reachable by keyboard to be scrolled (WCAG 2.1.1).
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={scrollBody ? 0 : undefined}
        className={cn(
          scrollBody &&
            "min-h-0 overflow-y-auto overscroll-contain focus-visible:ring-2 focus-visible:outline-none",
          "mt-2 space-y-2 leading-relaxed [&_kbd]:rounded [&_kbd]:border [&_kbd]:border-current/30 [&_kbd]:px-1 [&_kbd]:font-mono [&_kbd]:text-xs",
          bodyClassName,
        )}
      >
        {children}
      </div>
      <div
        className={cn("flex flex-wrap items-center gap-2", collapsed ? "mt-2" : "mt-3")}
      >
        {actions}
        {onToggleDetails ? (
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-controls={`${id}-body`}
            onClick={onToggleDetails}
            className="rounded-md px-2 py-1.5 text-xs underline-offset-2 opacity-80 hover:underline focus-visible:ring-2 focus-visible:outline-none max-sm:min-h-11"
          >
            {collapsed ? "Details" : "Hide details"}
          </button>
        ) : null}
      </div>
    </section>
  );
}
