import { useEffect, useRef, useState, type ReactNode } from "react";
import { GuideCard } from "../components/ui/GuideCard";
import { writeGuideOutcome } from "../lib/guide";

/**
 * Bethesda's first-visit guide. The city's claim is a layered one — mapped
 * streets and terrain, modeled buildings, simulated people and events — and
 * its central action is to change the city and watch the simulation answer.
 * The guide walks a newcomer through both with the city's own controls:
 * Survey, Evidence view and scenario telemetry. Every step can be done by hand,
 * and the guide never writes simulation state itself: the event is injected
 * by the visitor, through the same form and the same recorded command.
 *
 * It lives in `src/bethesda/` so the city stays removable (AGENTS.md); it
 * shares only the card (`GuideCard`) and the offer rules (`lib/guide.ts`).
 */

/** Versioned: a guide that changes what it teaches is offered again. */
export const BETHESDA_GUIDE_KEY = "lop-nur-twin:bethesda-guide:v1";

/** The event the guide suggests; any event the visitor injects completes the step. */
export const BETHESDA_GUIDE_EVENT = "A parade starts on Wisconsin Avenue.";

type Step = "welcome" | "survey" | "evidence" | "event" | "next";
const STEPS: readonly Step[] = ["welcome", "survey", "evidence", "event", "next"];
const COUNTED = STEPS.slice(1);

export interface BethesdaGuideProps {
  /** Whether the guide was opened by the visitor (Help) rather than offered. */
  requested: boolean;
  surveying: boolean;
  onSurvey: () => void;
  evidenceOn: boolean;
  onEvidence: () => void;
  /** Opens scenario telemetry with the suggested event filled in. */
  onOpenTelemetry: (text: string) => void;
  /** Whether scenario telemetry is open: the guide steps aside while it is. */
  telemetryOpen: boolean;
  /** How many scenarios this run has recorded; a rise during the event step answers it. */
  eventCount: number;
  onClose: () => void;
  className?: string;
  button: string;
}

export function BethesdaGuide({
  requested,
  surveying,
  onSurvey,
  evidenceOn,
  onEvidence,
  onOpenTelemetry,
  telemetryOpen,
  eventCount,
  onClose,
  className,
  button,
}: BethesdaGuideProps) {
  const [step, setStep] = useState<Step>("welcome");
  const eventsAtStep = useRef(eventCount);
  useEffect(() => {
    if (step === "event") eventsAtStep.current = eventCount;
    // Only the moment the step begins counts as its baseline.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // Scenario telemetry is the event step's own interface; the card returns
  // when it closes, with the answer.
  if (telemetryOpen) return null;

  const next = STEPS[STEPS.indexOf(step) + 1];
  const go = () => next !== undefined && setStep(next);
  const close = (outcome: "finished" | "dismissed") => {
    writeGuideOutcome(BETHESDA_GUIDE_KEY, outcome);
    onClose();
  };
  const primary = (label: string, onClick: () => void) => (
    <button
      type="button"
      className={button + " bg-teal-200/15 font-semibold max-sm:min-h-11"}
      onClick={onClick}
    >
      {label}
    </button>
  );

  let title: string;
  let body: ReactNode;
  let actions: ReactNode;
  switch (step) {
    case "welcome":
      title = "Bethesda, Maryland, partly real";
      body = (
        <p>
          The streets and terrain are mapped from public data. The buildings are modeled,
          and the people and events are simulated. This short guide shows you how to tell
          them apart, then lets you change the city.
        </p>
      );
      actions = (
        <>
          {primary("Start the guide", go)}
          <button
            type="button"
            className={button + " border-transparent max-sm:min-h-11"}
            onClick={() => close("dismissed")}
          >
            Explore on my own
          </button>
        </>
      );
      break;
    case "survey":
      title = "Look from above";
      body = (
        <p>
          <strong>Survey</strong> orbits over the streets. <strong>Walk</strong> puts you
          on the pavement, and <strong>Pedestrian seat</strong> lets you choose for one
          simulated person.
        </p>
      );
      actions = surveying ? primary("Next", go) : primary("Switch to Survey", onSurvey);
      break;
    case "evidence":
      title = "Tell mapped from modeled";
      body = (
        <p>
          <strong>Evidence view</strong> replaces the detail with each building&apos;s
          massing, tinted by how its footprint and height are known. Its legend counts
          each class (on a phone, once this guide closes). Select any building for its
          dossier.
        </p>
      );
      actions = evidenceOn
        ? primary("Next", go)
        : primary("Turn on Evidence view", onEvidence);
      break;
    case "event": {
      const injected = eventCount > eventsAtStep.current;
      title = injected ? "The city is responding" : "Change the city";
      body = injected ? (
        <p>
          The event is now part of this run. People and traffic answer it by the
          simulation&apos;s rules; the map and the city pulse show the response. Nothing
          here happened in the real Bethesda.
        </p>
      ) : (
        <p>
          Scenario telemetry turns a sentence about a real place into a structured event.
          The guide fills in an example; press <strong>Inject event</strong>, or write
          your own. Backtick opens it at any time.
        </p>
      );
      actions = injected
        ? primary("Next", go)
        : primary("Open scenario telemetry", () => onOpenTelemetry(BETHESDA_GUIDE_EVENT));
      break;
    }
    case "next":
      title = "Keep exploring";
      body = (
        <ul className="list-disc space-y-1 pl-4">
          <li>
            <strong>Field notes</strong> say where each layer of the city comes from.
          </li>
          <li>The same seed and command log replay this exact run.</li>
          <li>
            Behind an unmarked door is the <strong>R.A.I.N. Lab</strong>, the
            project&apos;s research and development lab. Its experiments run on this
            simulator, never on the city you walk through.
          </li>
        </ul>
      );
      actions = primary("Finish", () => close("finished"));
      break;
  }

  const position = COUNTED.indexOf(step);
  return (
    <GuideCard
      id="bethesda-guide"
      stepLabel={
        position >= 0 ? `Guide · step ${position + 1} of ${COUNTED.length}` : "Welcome"
      }
      title={title}
      stepKey={step}
      takeFocusOnOpen={requested}
      onClose={() => close(step === "next" ? "finished" : "dismissed")}
      className={className}
      labelClassName="text-teal-200 opacity-100"
      bodyClassName="text-xs text-slate-300 [&_strong]:text-slate-100"
      closeClassName="hover:bg-teal-100/10 focus-visible:ring-teal-200"
      actions={actions}
    >
      {body}
    </GuideCard>
  );
}
