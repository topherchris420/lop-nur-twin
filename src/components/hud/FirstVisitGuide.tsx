import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EVIDENCE_CLASSIFICATION_META } from "@/lib/evidence";
import { effectiveClassification } from "@/lib/evidenceMode";
import { flyToStructure } from "@/lib/flyTo";
import { getStructure } from "@/lib/layout";
import {
  GUIDE_SUBJECT_ID,
  availableGuideSteps,
  guideRewindDate,
  readGuideOfferContext,
  shouldOfferGuide,
  writeGuideOutcome,
  type GuideStep,
} from "@/lib/onboarding";
import { useTwinStore } from "@/lib/store";
import { cn } from "@/lib/utils";

/**
 * The first-visit guide. A newcomer lands in a dense instrument panel; this
 * card walks them through one real investigation with the twin's own controls
 * (lens, dossier, timeline) and then gets out of the way.
 *
 * It is a card in the bottom dock, not a modal: the scene, the panels and the
 * keyboard shortcuts keep working throughout, and every step can also be done
 * by hand. It opens by itself once per browser (`onboarding.ts` decides when),
 * and Help reopens it. What it says about the building and the date is read
 * from the ledger, never typed here.
 */
export function FirstVisitGuide() {
  const ready = useTwinStore((s) => s.ready);
  const open = useTwinStore((s) => s.guideOpen);
  const setOpen = useTwinStore((s) => s.setGuideOpen);
  const evidenceMode = useTwinStore((s) => s.evidenceMode);
  const showLens = useTwinStore((s) => s.showLens);
  const toggleLens = useTwinStore((s) => s.toggleLens);
  const selectedId = useTwinStore((s) => s.selectedId);
  const select = useTwinStore((s) => s.select);
  const snapshotDate = useTwinStore((s) => s.snapshotDate);
  const setSnapshotDate = useTwinStore((s) => s.setSnapshotDate);
  const setCameraMode = useTwinStore((s) => s.setCameraMode);

  const steps = useMemo(() => availableGuideSteps(GUIDE_SUBJECT_ID), []);
  const counted: GuideStep[] = steps.filter((step) => step !== "welcome");
  const [step, setStep] = useState<GuideStep>("welcome");
  // Once shown, the claim step stays answered even after its record is closed,
  // which on a phone is the only way back to the guide.
  const [claimShown, setClaimShown] = useState(false);
  const decided = useRef(false);
  const autoOpening = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const moveFocus = useRef(false);

  // Offer the guide once, after the first frame, so it never sits on the boot
  // screen and is never decided before the page knows how it was reached.
  useEffect(() => {
    if (!ready || decided.current) return;
    decided.current = true;
    if (shouldOfferGuide(readGuideOfferContext())) {
      autoOpening.current = true;
      setOpen(true);
    }
  }, [ready, setOpen]);

  // A reopened guide starts again from the top and takes focus, because the
  // visitor asked for it; the first, automatic offer does not steal focus.
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open && !wasOpen.current) {
      setStep("welcome");
      setClaimShown(false);
      moveFocus.current = !autoOpening.current;
      autoOpening.current = false;
    }
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    if (!open || !moveFocus.current) return;
    moveFocus.current = false;
    headingRef.current?.focus();
  }, [open, step]);

  // Escape inside the guide closes the guide only. Stopping it here keeps the
  // scene's own Escape from also closing the dossier the guide just opened.
  const closeOnEscape = useRef<() => void>(() => undefined);
  useEffect(() => {
    const card = cardRef.current;
    if (!open || card === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      closeOnEscape.current();
    };
    card.addEventListener("keydown", onKeyDown);
    return () => card.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!open) return null;

  const def = getStructure(GUIDE_SUBJECT_ID);
  const rewindDate = guideRewindDate(GUIDE_SUBJECT_ID, evidenceMode);
  const classification = effectiveClassification(GUIDE_SUBJECT_ID);
  const classMeta =
    classification === undefined
      ? undefined
      : EVIDENCE_CLASSIFICATION_META[classification];

  const go = (next: GuideStep | undefined) => {
    if (next === undefined) return;
    // Keep focus with the guide when the visitor is driving it by keyboard.
    moveFocus.current = cardRef.current?.contains(document.activeElement) ?? false;
    setStep(next);
  };
  const nextStep = steps[steps.indexOf(step) + 1];
  const close = (outcome: "finished" | "dismissed") => {
    writeGuideOutcome(outcome);
    setOpen(false);
  };
  closeOnEscape.current = () => close(step === "next" ? "finished" : "dismissed");

  const position = counted.indexOf(step);
  let title: string;
  let body: ReactNode;
  let primary: ReactNode;
  let secondary: ReactNode = null;

  switch (step) {
    case "welcome":
      title = "A desert airfield, rebuilt from public sources";
      body = (
        <>
          <p>
            Every building records how we know it is there. This short guide shows you how
            to check one.
          </p>
        </>
      );
      primary = <Button onClick={() => go(nextStep)}>Start the guide</Button>;
      secondary = (
        <Button variant="ghost" onClick={() => close("dismissed")}>
          Explore on my own
        </Button>
      );
      break;

    case "lens":
      title = "See how each part is known";
      body = (
        <p>
          The evidence lens paints each building by how it is known: seen in imagery,
          described in a publication, inferred by us, or added to complete the scene.
          <span className="pointer-coarse:hidden">
            {" "}
            Press <kbd>L</kbd> to turn it on or off.
          </span>
        </p>
      );
      primary = showLens ? (
        <Button onClick={() => go(nextStep)}>Next</Button>
      ) : (
        <Button
          onClick={() => {
            toggleLens();
            go(nextStep);
          }}
        >
          Turn on the lens
        </Button>
      );
      break;

    case "claim": {
      const shown = claimShown || selectedId === GUIDE_SUBJECT_ID;
      title = "Open one claim";
      body = (
        <p>
          {def?.name ?? "This building"} is marked{" "}
          <strong>{classMeta?.label ?? "not stated"}</strong>. Its record says why, which
          sources it rests on and what is still unknown.
          {shown && selectedId === GUIDE_SUBJECT_ID && (
            <span className="sm:hidden"> Close the record to continue.</span>
          )}
        </p>
      );
      primary = shown ? (
        <Button onClick={() => go(nextStep)}>Next</Button>
      ) : (
        <Button
          onClick={() => {
            if (def === undefined) return;
            setCameraMode("orbit");
            select(def.id);
            flyToStructure(def);
            setClaimShown(true);
          }}
        >
          Show {def?.name ?? "the building"}
        </Button>
      );
      break;
    }

    case "timeline": {
      const rewound = rewindDate !== null && snapshotDate === rewindDate;
      title = "Go back to before the evidence";
      body = (
        <p>
          On {rewindDate ?? "an earlier date"}, public sources did not yet establish this
          building, so it is drawn as an outline. An outline means the evidence was
          missing, not the building.
        </p>
      );
      primary = rewound ? (
        <Button onClick={() => go(nextStep)}>Next</Button>
      ) : (
        <Button onClick={() => setSnapshotDate(rewindDate)}>
          Rewind to {rewindDate}
        </Button>
      );
      break;
    }

    case "next":
      title = "Keep investigating";
      body = (
        <ul className="list-disc space-y-1 pl-4">
          <li>Select any building to open its record.</li>
          <li>
            <strong>Worlds</strong> in the toolbar opens Bethesda, Noeterra and the lab.
            <span className="pointer-coarse:hidden">
              {" "}
              Press <kbd>H</kbd> for every control.
            </span>
          </li>
          <li>
            <Link to="/analysis" className="text-primary underline underline-offset-2">
              Read every claim as a table
            </Link>
            , with or without 3D.
          </li>
        </ul>
      );
      primary = <Button onClick={() => close("finished")}>Finish</Button>;
      secondary =
        snapshotDate !== null ? (
          <Button variant="outline" onClick={() => setSnapshotDate(null)}>
            Back to the present
          </Button>
        ) : null;
      break;
  }

  return (
    <section
      ref={cardRef}
      aria-labelledby="first-visit-guide-title"
      className={cn(
        "first-visit-guide hud-panel pointer-events-auto px-3 py-2.5 text-sm sm:px-4 sm:py-3",
        "[&_button]:min-h-11 sm:[&_button]:min-h-9",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-muted-foreground font-mono text-[10px] tracking-[0.18em] uppercase">
            {position >= 0
              ? `Guide · step ${position + 1} of ${counted.length}`
              : "Welcome"}
          </p>
          <h2
            id="first-visit-guide-title"
            ref={headingRef}
            tabIndex={-1}
            className="mt-1 text-base leading-snug font-semibold focus-visible:outline-none"
          >
            {title}
          </h2>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close the guide"
          title="Close the guide (Esc)"
          onClick={() => close(step === "next" ? "finished" : "dismissed")}
        >
          <X />
        </Button>
      </div>
      <div
        className="text-muted-foreground mt-2 space-y-2 leading-relaxed [&_kbd]:rounded [&_kbd]:border [&_kbd]:border-border [&_kbd]:px-1 [&_kbd]:font-mono [&_kbd]:text-xs [&_strong]:text-foreground"
        aria-live="polite"
      >
        {body}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {primary}
        {secondary}
        {step === "welcome" && (
          <Link
            to="/analysis"
            className="text-muted-foreground hover:text-foreground text-xs underline underline-offset-2 sm:ml-auto"
          >
            No 3D? Read the evidence as a table
          </Link>
        )}
      </div>
    </section>
  );
}
