import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { GuideCard } from "@/components/ui/GuideCard";
import { Arrival } from "@/components/hud/Arrival";
import { ShareButton } from "@/components/hud/ShareButton";
import { ARRIVAL_SECONDS, arrivalView } from "@/lib/arrival";
import { readGuideOfferContext, shouldOfferGuide, writeGuideOutcome } from "@/lib/guide";
import { EVIDENCE_CLASSIFICATION_META } from "@/lib/evidence";
import { effectiveClassification } from "@/lib/evidenceMode";
import { flyToStructure } from "@/lib/flyTo";
import { getStructure } from "@/lib/layout";
import { STRUCTURE_TABLE_ID } from "@/lib/pageSections";
import {
  GUIDE_STORAGE_KEY,
  GUIDE_SUBJECT_ID,
  PURPOSEFUL_PARAMS,
  availableGuideSteps,
  guideRewindDate,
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
 *
 * When it opens by itself its welcome is the arrival (`Arrival.tsx`): the
 * instruments wait and the camera comes down to the airfield. Reopened from
 * Help, it is an ordinary card, because that visitor is already at work.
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
  const arrival = useTwinStore((s) => s.arrival);
  const setArrival = useTwinStore((s) => s.setArrival);
  const requestFlyTo = useTwinStore((s) => s.requestFlyTo);

  const steps = useMemo(() => availableGuideSteps(GUIDE_SUBJECT_ID), []);
  const counted: GuideStep[] = steps.filter((step) => step !== "welcome");
  const [step, setStep] = useState<GuideStep>("welcome");
  // Once shown, the claim step stays answered even if the visitor closes its record.
  const [claimShown, setClaimShown] = useState(false);
  const decided = useRef(false);
  const autoOpening = useRef(false);
  const [takeFocus, setTakeFocus] = useState(false);

  // Whether this visit is offered the guide is settled before the first paint,
  // so the instruments of a visit that will arrive never show and then vanish.
  // Leaving the page ends the arrival: the store outlives the route.
  useLayoutEffect(() => {
    setArrival(
      shouldOfferGuide(readGuideOfferContext(GUIDE_STORAGE_KEY, PURPOSEFUL_PARAMS)),
    );
    return () => setArrival(false);
  }, [setArrival]);

  // The guide itself waits for the first frame, so it never sits on the boot
  // screen. The camera starts down as that screen lifts.
  useEffect(() => {
    if (!ready || decided.current) return;
    decided.current = true;
    if (!useTwinStore.getState().arrival) return;
    autoOpening.current = true;
    setOpen(true);
    const view = arrivalView(window.innerWidth / window.innerHeight);
    requestFlyTo(view.position, view.target, ARRIVAL_SECONDS);
  }, [ready, setOpen, requestFlyTo]);

  // Using the twin ends the arrival: whoever opens a building, a panel or
  // another camera wants the instruments that go with it.
  useEffect(() => {
    if (!arrival) return;
    return useTwinStore.subscribe((state, previous) => {
      const used =
        state.selectedId !== null ||
        state.showIndex ||
        state.showResearch ||
        state.showHelp ||
        state.measureMode ||
        state.cameraMode !== "orbit" ||
        state.compactHud !== previous.compactHud ||
        state.snapshotDate !== previous.snapshotDate;
      if (used) setArrival(false);
    });
  }, [arrival, setArrival]);

  // A reopened guide starts again from the top and takes focus, because the
  // visitor asked for it; the first, automatic offer does not steal focus.
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open && !wasOpen.current) {
      setStep("welcome");
      setClaimShown(false);
      setTakeFocus(!autoOpening.current);
      autoOpening.current = false;
    }
    wasOpen.current = open;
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
    setStep(next);
  };
  const nextStep = steps[steps.indexOf(step) + 1];
  const close = (outcome: "finished" | "dismissed") => {
    writeGuideOutcome(GUIDE_STORAGE_KEY, outcome);
    // The guide rewound the airfield to make a point. Finished, it hands it back
    // whole: on a phone the timeline that explains the outlines folds away with it.
    if (outcome === "finished") setSnapshotDate(null);
    setArrival(false);
    setOpen(false);
  };

  if (arrival && step === "welcome")
    return (
      <Arrival
        id="first-visit-guide"
        onStart={() => {
          setArrival(false);
          setTakeFocus(true);
          go(nextStep);
        }}
        onExplore={() => close("dismissed")}
      />
    );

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
            <strong>Worlds</strong> in the toolbar opens Bethesda, Noeterra and the
            R.A.I.N. Lab, the project&apos;s research and development lab.
            <span className="pointer-coarse:hidden">
              {" "}
              Press <kbd>H</kbd> for every control.
            </span>
          </li>
          <li>
            <Link
              to="/analysis"
              hash={STRUCTURE_TABLE_ID}
              className="text-primary underline underline-offset-2"
            >
              Read every claim as a table
            </Link>
            , with or without 3D.
          </li>
          {snapshotDate !== null && <li>Finish brings the airfield back to today.</li>}
        </ul>
      );
      primary = <Button onClick={() => close("finished")}>Finish</Button>;
      secondary = (
        <ShareButton variant="outline" size="default">
          Share this view
        </ShareButton>
      );
      break;
  }

  return (
    <GuideCard
      id="first-visit-guide"
      stepLabel={
        position >= 0 ? `Guide · step ${position + 1} of ${counted.length}` : "Welcome"
      }
      title={title}
      stepKey={step}
      takeFocusOnOpen={takeFocus}
      onClose={() => close(step === "next" ? "finished" : "dismissed")}
      className={cn(
        "first-visit-guide hud-panel px-3 py-2.5 text-sm sm:px-4 sm:py-3",
        "[&_button]:min-h-11 sm:[&_button]:min-h-9",
      )}
      labelClassName="text-muted-foreground opacity-100"
      bodyClassName="text-muted-foreground [&_strong]:text-foreground"
      closeClassName="hover:bg-accent focus-visible:ring-ring"
      actions={
        <>
          {primary}
          {secondary}
          {step === "welcome" && (
            <Link
              to="/analysis"
              hash={STRUCTURE_TABLE_ID}
              className="text-muted-foreground hover:text-foreground text-xs underline underline-offset-2 sm:ml-auto"
            >
              No 3D? Read the evidence as a table
            </Link>
          )}
        </>
      }
    >
      {body}
    </GuideCard>
  );
}
