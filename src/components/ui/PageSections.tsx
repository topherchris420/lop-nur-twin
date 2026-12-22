import { useEffect, useRef, useState } from "react";
import { currentSection } from "@/lib/pageSections";
import { cn } from "@/lib/utils";

export interface PageSection {
  /** The id of the section's heading, which the link goes to. */
  id: string;
  label: string;
  /** How many rows it holds, where that is worth knowing before going there. */
  count?: number;
}

/**
 * The sections of a long page, on a strip that stays at the top of the screen.
 *
 * One strip at every width: on a phone it scrolls sideways and keeps the
 * section being read in view. The links are plain fragments, so they work
 * before any of this has run and can be copied, and `aria-current` says in the
 * markup what the underline says on screen.
 */
export function PageSections({ sections }: { sections: readonly PageSection[] }) {
  const strip = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState<string>();

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const root = document.documentElement;
      setCurrent(
        currentSection(
          sections.flatMap(({ id }) => {
            const heading = document.getElementById(id);
            return heading === null
              ? []
              : [{ id, top: heading.getBoundingClientRect().top }];
          }),
          {
            line: window.innerHeight * 0.25,
            atEnd: window.scrollY + window.innerHeight >= root.scrollHeight - 2,
          },
        ),
      );
    };
    const queue = () => {
      if (frame === 0) frame = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, [sections]);

  // Moves the strip only. `scrollIntoView` would also move the page.
  useEffect(() => {
    const nav = strip.current;
    const link = nav?.querySelector<HTMLElement>("[aria-current]");
    if (!nav || !link) return;
    nav.scrollLeft = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
  }, [current]);

  return (
    <nav
      ref={strip}
      aria-label="On this page"
      className="page-sections border-border bg-background sticky top-0 z-30 -mx-4 mt-8 overflow-x-auto border-y px-2 sm:-mx-8 sm:px-6 print:hidden"
    >
      <ul className="flex w-max">
        {sections.map(({ id, label, count }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={current === id ? "location" : undefined}
              className={cn(
                "focus-visible:ring-ring flex h-11 items-center gap-1.5 border-b-2 px-2.5 text-sm whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
                current === id
                  ? "border-primary text-foreground"
                  : "text-muted-foreground hover:text-foreground border-transparent",
              )}
            >
              {label}
              {count === undefined ? null : (
                <span className="text-muted-foreground font-mono text-[10px] tabular-nums">
                  {count}
                </span>
              )}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
