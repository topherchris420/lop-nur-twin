import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ChevronDown, Compass } from "lucide-react";
import { useTwinStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { EXTERNAL_LINK_PROPS, safeExternalHref } from "@/lib/safeUrl";
import { isPhoneScreen, usePhoneScreen } from "@/lib/hudPanels";
import { WORLDS, type LayerWorld, type World, type WorldId } from "@/lib/worlds";
import { SleeveFilmLink } from "@/components/SleeveFilmLink";

export const WORLD_RESOLVE_EVENT = "lop-nur:world-resolution";

/** Asks `AnomalyGate` to open a world that is a layer over the twin. */
export function resolveWorld(world: LayerWorld): void {
  if (world !== "lop-nur")
    window.dispatchEvent(new CustomEvent(WORLD_RESOLVE_EVENT, { detail: world }));
}

/**
 * A navigation disclosure, with ordinary links and buttons rather than menu
 * roles. `followsPanels` hides it with the twin's panels, except on a phone,
 * whose panels start folded and where it is the way to everywhere else. `side`
 * is the edge of the screen the list opens from.
 */
export function WorldSwitcher({
  current = "lop-nur",
  onResolve,
  onNavigate,
  followsPanels = false,
  side = "right",
}: {
  current?: WorldId;
  onResolve: (world: LayerWorld) => void;
  onNavigate?: () => void;
  followsPanels?: boolean;
  side?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const compact = useTwinStore((state) => state.compactHud);
  const phone = usePhoneScreen();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLElement>(null);
  const contains = useCallback(
    (target: EventTarget | null) =>
      target instanceof Node &&
      (trigger.current?.contains(target) || menu.current?.contains(target)),
    [],
  );
  const closeAndFocus = useCallback(() => {
    setOpen(false);
    trigger.current?.focus();
  }, []);

  useEffect(() => {
    if (!followsPanels) return;
    return useTwinStore.subscribe((state, previous) => {
      if (!state.compactHud || previous.compactHud || isPhoneScreen()) return;
      // Move focus before React removes the active disclosure or its trigger.
      if (contains(document.activeElement))
        document.getElementById("hud-panels-toggle")?.focus();
      setOpen(false);
    });
  }, [contains, followsPanels]);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const dismiss = (event: PointerEvent) => {
      if (contains(event.target)) return;
      setOpen(false);
      // Let the pointer's default focus action run first. A clicked control
      // keeps focus; a non-focusable canvas gets the disclosure as a fallback.
      window.setTimeout(() => {
        if (document.activeElement === document.body) trigger.current?.focus();
      }, 0);
    };
    const blur = (event: FocusEvent) => {
      if (!contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", blur);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", blur);
    };
  }, [contains, open]);

  const choose = (world: LayerWorld) => {
    closeAndFocus();
    onResolve(world);
  };
  const leave = () => {
    closeAndFocus();
    onNavigate?.();
  };
  const itemClass =
    "flex min-h-12 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300";
  if (followsPanels && compact && !phone) return null;

  return (
    <span className="world-switcher">
      <button
        ref={trigger}
        type="button"
        className="world-switcher-trigger flex h-8 items-center gap-1.5 rounded-md bg-white/10 px-2 font-mono text-[10px] tracking-[.1em] uppercase hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-teal-300"
        aria-expanded={open}
        aria-controls={id}
        onClick={(event) => {
          // The first-person controller listens for document clicks to lock
          // the pointer. Choosing a world is a navigation action.
          event.stopPropagation();
          setOpen((value) => !value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Tab" && !event.shiftKey && open) {
            event.preventDefault();
            menu.current?.querySelector<HTMLButtonElement>("button")?.focus();
          }
          if (event.key === "Escape" && open) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
          }
        }}
      >
        <Compass size={15} aria-hidden="true" />
        Worlds
        <ChevronDown size={12} aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          // Delegate input from the native links/buttons, and keep clicks on
          // the disclosure's gaps from locking the first-person pointer.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
          <nav
            ref={menu}
            id={id}
            data-world-navigation="open"
            aria-label="World switcher"
            onClick={(event) => event.stopPropagation()}
            className={cn(
              "fixed top-16 z-[100] max-h-[calc(100dvh-5rem)] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain rounded-xl border border-white/20 bg-[#0c191d] p-2 text-slate-100 shadow-2xl",
              side === "left" ? "left-3" : "right-3 sm:right-4",
            )}
            onKeyDown={(event) => {
              if (event.key === "Tab") {
                const items =
                  menu.current?.querySelectorAll<HTMLElement>("button, a[href]");
                if (event.shiftKey && document.activeElement === items?.[0]) {
                  event.preventDefault();
                  trigger.current?.focus();
                } else if (
                  !event.shiftKey &&
                  document.activeElement === items?.[items.length - 1]
                ) {
                  // A portal is last in the DOM. Continue after its trigger instead.
                  const following = [
                    ...document.querySelectorAll<HTMLElement>(
                      "button, a[href], input, select, textarea, [tabindex='0']",
                    ),
                  ].filter(
                    (item) =>
                      item.getClientRects().length &&
                      !item.matches(":disabled, [tabindex='-1']") &&
                      !item.closest("[inert], [aria-hidden='true']") &&
                      !menu.current?.contains(item),
                  );
                  const next = following[following.indexOf(trigger.current!) + 1];
                  if (next) {
                    event.preventDefault();
                    setOpen(false);
                    next.focus();
                  }
                }
                event.stopPropagation();
              } else if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                closeAndFocus();
              } else if (event.key.toLowerCase() !== "v") {
                // Keyboard navigation must not pan the world behind the list.
                event.stopPropagation();
              }
            }}
          >
            <p className="px-3 pt-2 pb-1 font-mono text-[10px] tracking-[.18em] text-teal-200 uppercase">
              Explore the worlds
            </p>
            <ul>
              {WORLDS.map((world) => (
                <li key={world.id}>
                  <WorldChoice
                    world={world}
                    current={world.id === current}
                    className={itemClass}
                    onChoose={choose}
                    onLeave={leave}
                    onClose={closeAndFocus}
                  />
                </li>
              ))}
            </ul>
            <div className="mt-2 border-t border-white/15 pt-1">
              <Link className={itemClass} to="/guide" onClick={leave}>
                <span className="text-xs">Field guide and research context</span>
                <span aria-hidden="true">→</span>
              </Link>
              <SleeveFilmLink
                className="w-full justify-between bg-amber-200/5 px-2 hover:bg-amber-200/10"
                onOpen={closeAndFocus}
              />
            </div>
          </nav>,
          document.body,
        )}
    </span>
  );
}

/** One destination: a button for a layer, a link for a page of its own. */
function WorldChoice({
  world,
  current,
  className,
  onChoose,
  onLeave,
  onClose,
}: {
  world: World;
  current: boolean;
  className: string;
  onChoose: (layer: LayerWorld) => void;
  onLeave: () => void;
  onClose: () => void;
}) {
  // The first inner span is the world's name alone: the navigation check
  // (`tools/world-navigation.mjs`) finds a destination by it.
  const label = (
    <span>
      <span className="block text-sm font-medium">{world.title}</span>
      <span className="block text-xs text-slate-200">{world.invitation}</span>
      <span className="block text-[11px] text-slate-400">{world.basis}</span>
    </span>
  );
  const { entry } = world;
  if (entry.kind === "layer")
    return (
      <button
        type="button"
        className={className}
        aria-current={current ? "location" : undefined}
        onClick={() => onChoose(entry.layer)}
      >
        {label}
        {current && <span className="shrink-0 text-[10px] text-teal-200">Current</span>}
      </button>
    );
  if (entry.kind === "route")
    return (
      <Link className={className} to={entry.to} onClick={onLeave}>
        {label}
        {current && <span className="shrink-0 text-[10px] text-teal-200">Current</span>}
      </Link>
    );
  return (
    <a
      className={className}
      href={safeExternalHref(entry.href)}
      {...EXTERNAL_LINK_PROPS}
      onClick={onClose}
      onAuxClick={onClose}
    >
      {label}
      <ArrowUpRight size={16} className="shrink-0" aria-hidden="true" />
    </a>
  );
}
