import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { GuideCard } from "@/components/ui/GuideCard";
import { writeGuideOutcome } from "@/lib/guide";
import { cn } from "@/lib/utils";

/**
 * Noeterra's first-visit guide. A newcomer arrives in a world where they rule
 * one nation (or watch them all) and every other nation is ruled by an
 * autonomous agent. The guide teaches the game's loop with the game's own
 * controls: give orders (or read a mind), jump forward a season and read what
 * happened, then check the record by replaying it. Every step can be done by
 * hand, and the guide never plays for the visitor: the season it suggests is
 * resolved by the same `jump` the button runs, with the orders they picked.
 *
 * A shared link (`?scenario=…&play=…`) is how most people start a game, so it
 * is not treated as a purposeful deep link; automated browsers still skip it.
 */

/** Versioned: a guide that changes what it teaches is offered again. */
export const NOETERRA_GUIDE_KEY = "lop-nur-twin:noeterra-guide:v1";

type Step = "welcome" | "orders" | "mind" | "jump" | "verify" | "next";

export interface NoeterraGuideProps {
  /** Whether the visitor opened it (the Guide button) rather than being offered it. */
  requested: boolean;
  /** The visitor's nation, or null for an observer. */
  nation: string | null;
  /** The season count; a rise during the jump step answers it. */
  turn: number;
  busy: boolean;
  /** Whether the nation panel shows the given tab. */
  ordersShown: boolean;
  mindShown: boolean;
  onShowOrders: () => void;
  onShowMind: () => void;
  onJump: () => void;
  onVerify: () => void;
  onClose: () => void;
  className?: string;
}

/** Below Tailwind's `sm` breakpoint, as the game's own panels count it. */
function useNarrowScreen(): boolean {
  const query = "(max-width: 639px)";
  const [narrow, setNarrow] = useState(() => window.matchMedia?.(query).matches === true);
  useEffect(() => {
    const list = window.matchMedia?.(query);
    if (!list) return;
    const update = () => setNarrow(list.matches);
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, []);
  return narrow;
}

const BUTTON =
  "rounded-lg px-3 py-1.5 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:outline-none max-sm:min-h-11";

export function NoeterraGuide({
  requested,
  nation,
  turn,
  busy,
  ordersShown,
  mindShown,
  onShowOrders,
  onShowMind,
  onJump,
  onVerify,
  onClose,
  className,
}: NoeterraGuideProps) {
  const steps: readonly Step[] =
    nation !== null
      ? ["welcome", "orders", "jump", "verify", "next"]
      : ["welcome", "mind", "jump", "verify", "next"];
  const counted = steps.slice(1);
  const [step, setStep] = useState<Step>("welcome");
  const [verified, setVerified] = useState(false);
  // On a phone the card and the panel a step opens cannot both fit, so when the
  // visitor does the step's action the card folds to its heading and Next;
  // Details brings the text back. A step whose panel is already open when it
  // begins keeps its text, so it is read once, and can be folded by hand.
  const narrow = useNarrowScreen();
  const [details, setDetails] = useState<boolean | null>(null);
  const turnAtStep = useRef(turn);
  // A layout effect, so the baseline is set before the fold below reads it.
  useLayoutEffect(() => {
    if (step === "jump") turnAtStep.current = turn;
    // Only the moment the step begins counts as its baseline.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const next = steps[steps.indexOf(step) + 1];
  const go = () => next !== undefined && setStep(next);
  const close = (outcome: "finished" | "dismissed") => {
    writeGuideOutcome(NOETERRA_GUIDE_KEY, outcome);
    onClose();
  };
  const primary = (label: string, onClick: () => void, disabled = false) => (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(BUTTON, "nt-jump text-white disabled:opacity-40")}
    >
      {label}
    </button>
  );

  let title: string;
  let body: ReactNode;
  let actions: ReactNode;
  switch (step) {
    case "welcome":
      title = nation !== null ? `Your realm: ${nation}` : "You are watching";
      body = (
        <p>
          {nation !== null
            ? "Every other nation is ruled by an autonomous agent with its own memory and goals. "
            : "Every nation here is ruled by an autonomous agent with its own memory and goals. "}
          What follows is an illustrative simulation, not history: it shows what these
          rules do, never what happened. This short guide walks through one season.
        </p>
      );
      actions = (
        <>
          {primary("Start the guide", go)}
          <button
            type="button"
            onClick={() => close("dismissed")}
            className={cn(BUTTON, "text-white/80 hover:bg-white/10")}
          >
            Explore on my own
          </button>
        </>
      );
      break;
    case "orders":
      title = "Choose this season's orders";
      body = (
        <p>
          The <strong>Orders</strong> tab lists what your realm can do this season: march,
          recruit, fortify, develop, propose a treaty. Pick up to six, or none; an order
          the season cannot carry out is refused, and you are told why.
        </p>
      );
      actions = ordersShown
        ? primary("Next", go)
        : primary("Show my orders", onShowOrders);
      break;
    case "mind":
      title = "Read a ruler's mind";
      body = (
        <p>
          The <strong>Mind</strong> tab shows what a nation&apos;s agent sees: its goals,
          its memories and the reasons for its recent decisions. Select any province on
          the map to read the nation that holds it.
        </p>
      );
      actions = mindShown ? primary("Next", go) : primary("Show a mind", onShowMind);
      break;
    case "jump": {
      const passed = turn > turnAtStep.current;
      title = passed ? "A season has passed" : "Jump forward";
      body = passed ? (
        <p>
          Every nation&apos;s orders resolved at once. <strong>Events</strong> lists what
          happened, one at a time; select one to see where on the map.
        </p>
      ) : (
        <p>
          {nation !== null
            ? "Your orders are sent with everyone else's and resolve together. "
            : "Each agent sends its orders and they resolve together. "}
          The buttons at the top jump one season, a year or five years.
        </p>
      );
      actions = passed
        ? primary("Next", go)
        : primary(busy ? "Resolving…" : "Jump one season", onJump, busy);
      break;
    }
    case "verify":
      title = "Check the record";
      body = verified ? (
        <p>
          The replay&apos;s answer is shown at the top of the screen. The same check runs
          when a saved history is loaded, so a shared game can be trusted to be the one
          that was played.
        </p>
      ) : (
        <p>
          Every season is recorded. <strong>Verify replay</strong>, in the tools at the
          bottom, plays the whole history again from its seed and compares each
          season&apos;s state hash with the one recorded.
        </p>
      );
      actions = verified
        ? primary("Next", go)
        : primary("Verify replay", () => {
            onVerify();
            setVerified(true);
          });
      break;
    case "next":
      title = "Keep playing";
      body = (
        <ul className="list-disc space-y-1 pl-4">
          <li>
            {nation !== null ? (
              <>
                <strong>Advisor</strong> shows what your court sees;{" "}
                <strong>Diplomacy</strong> answers proposals and sends letters.
              </>
            ) : (
              <>
                <strong>Diplomacy</strong> shows each nation&apos;s relations and wars.
              </>
            )}
          </li>
          <li>
            <strong>Save history</strong> keeps this game as a file anyone can verify.
          </li>
          <li>
            The <strong>R.A.I.N. Lab</strong>, the project&apos;s R&amp;D lab, runs
            preregistered experiments on these worlds. It is under <strong>Worlds</strong>{" "}
            on the twin.
          </li>
          <li>
            <strong>Guide</strong>, in the tools, brings this back.
          </li>
        </ul>
      );
      actions = primary("Finish", () => close("finished"));
      break;
  }

  const done =
    (step === "orders" && ordersShown) ||
    (step === "mind" && mindShown) ||
    (step === "jump" && turn > turnAtStep.current);
  useLayoutEffect(() => setDetails(done ? true : null), [step]); // eslint-disable-line react-hooks/exhaustive-deps -- only the step's start counts
  const foldable = narrow && done;
  const collapsed = foldable && details !== true;

  const position = counted.indexOf(step);
  return (
    <GuideCard
      id="noeterra-guide"
      stepLabel={
        position >= 0 ? `Guide · step ${position + 1} of ${counted.length}` : "Welcome"
      }
      title={title}
      // A step's answer (the season resolved, the replay checked) re-announces
      // the card and takes focus back from the button that disabled itself.
      stepKey={`${step}:${done}:${verified}`}
      takeFocusOnOpen={requested}
      collapsed={collapsed}
      scrollBody
      onToggleDetails={foldable ? () => setDetails(collapsed) : undefined}
      onClose={() => close(step === "next" ? "finished" : "dismissed")}
      className={className}
      labelClassName="text-amber-200 opacity-100"
      bodyClassName="text-sm text-white/75 [&_strong]:text-white"
      closeClassName="focus-visible:ring-amber-200"
      actions={actions}
    >
      {body}
    </GuideCard>
  );
}
