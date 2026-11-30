import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { EVIDENCE_CLASSIFICATIONS, type EvidenceClassification } from "@/lib/evidence";
import { LENS_PALETTE } from "@/lib/evidenceLens";
import type { EvidenceMode } from "@/lib/evidenceMode";
import {
  subjectDrawState,
  subjectLensClassification,
  type DrawState,
} from "@/lib/drawState";
import { localToProjected } from "@/lib/geospatial";
import {
  PLAN_PAVEMENTS,
  PLAN_STRUCTURES,
  compoundExtent,
  extentHeight,
  extentWidth,
  formatGridValue,
  getPlanSubject,
  nearestInDirection,
  niceScaleLength,
  planGrid,
  type PlanDirection,
  type PlanPoint,
  type PlanShape,
  type PlanSubject,
} from "@/lib/sitePlan";
import { isCoarsePointer } from "@/lib/touchInput";
import { cn } from "@/lib/utils";

/**
 * The compound as a scale drawing, painted by evidence status.
 *
 * One SVG, sized by its column, drawn in site metres: the viewBox *is* the
 * ground, so a footprint is the footprint `layout.ts` gives the scene and the
 * scale bar is true at any width. Everything that should stay a constant size
 * on screen — strokes, dashes, glyphs, labels — is multiplied by `u`, the
 * metres one CSS pixel covers, which a ResizeObserver keeps current.
 *
 * It renders `drawState.ts`'s three answers and nothing else: a solid subject
 * is filled and outlined in its status colour and line pattern, and a
 * structure carries its status glyph, so the plan reads in greyscale; a ghost
 * is a blue-grey outline (in today's model, not established on the chosen
 * date); a withheld subject is not drawn and cannot be reached.
 *
 * Every footprint is a link — to the claim the page would open for it — so a
 * new tab or a screen reader's link list works. On a plain click or Enter the
 * host decides what selection means. The structures are one tab stop with a
 * roving focus: the arrow keys move to the nearest footprint in that
 * direction, as a sighted reader's eye would, and Home and End go to the
 * first and last in reading order.
 */

export interface SitePlanProps {
  snapshotDate: string | null;
  evidenceMode: EvidenceMode;
  /** The subject the host has selected: ringed, and the roving focus starts there. */
  selectedId?: string;
  /** A plain click or Enter on a footprint. */
  onSelect: (id: string) => void;
  /** Where each footprint's link points, for a new tab or a link list. */
  hrefFor: (id: string) => string;
  /** The plan's accessible name. */
  label: string;
  /** `panel` sits on the app's dark cards; `print` floats over the lakebed plate. */
  tone?: "panel" | "print";
  className?: string;
}

/** The scene's ghost colour, as the minimap draws it. */
const GHOST_COLOR = "#a9bfd3";
/** Pixels of width assumed before the first measurement. */
const INITIAL_WIDTH_PX = 720;
const EXTENT = compoundExtent();
const VIEW_W = extentWidth(EXTENT);
const VIEW_H = extentHeight(EXTENT);
const GRID = planGrid(EXTENT, 100);
const SCALE_M = niceScaleLength(VIEW_W * 0.22);

/**
 * A footprint's link. React types an `<a>` as HTML wherever it sits, though
 * inside an `<svg>` the browser makes it an SVGAElement; focus is all the plan
 * needs from it.
 */
type Focusable = Pick<HTMLOrSVGElement, "focus">;

const ARROW_DIRECTIONS: Partial<Record<string, PlanDirection>> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

interface PlanState {
  draw: DrawState;
  classification: EvidenceClassification | undefined;
}

function planStates(
  snapshotDate: string | null,
  evidenceMode: EvidenceMode,
): ReadonlyMap<string, PlanState> {
  const states = new Map<string, PlanState>();
  for (const subject of [...PLAN_PAVEMENTS, ...PLAN_STRUCTURES]) {
    states.set(subject.id, {
      draw: subjectDrawState(subject.id, snapshotDate, evidenceMode),
      classification: subjectLensClassification(subject.id, snapshotDate, evidenceMode),
    });
  }
  return states;
}

/** How the plan describes a subject's state, for its link and the readout. */
export function planStatusText(state: PlanState, snapshotDate: string | null): string {
  if (state.classification !== undefined) return LENS_PALETTE[state.classification].label;
  return snapshotDate === null
    ? "Withheld by the evidence mode"
    : `Outlined: not publicly established on ${snapshotDate}`;
}

function pointsAttr(ring: readonly PlanPoint[]): string {
  return ring.map(([x, z]) => `${x.toFixed(2)},${z.toFixed(2)}`).join(" ");
}

function dashAttr(dash: readonly number[], u: number): string | undefined {
  return dash.length === 0 ? undefined : dash.map((d) => (d * u).toFixed(3)).join(" ");
}

/**
 * A parked aircraft is drawn as a delta pointing along its heading, not as
 * the box it is modelled in: a rectangle on a plan reads as a building. The
 * rotation is the footprint's own (`yawedRectangle` in `layout.ts`), whose
 * nose is local −z, as the site map draws it.
 */
function aircraftPath(subject: PlanSubject): string {
  const [w, l] = subject.dimensions;
  const [cx, cz] = subject.center;
  const local: PlanPoint[] = [
    [0, -l / 2],
    [w / 2, l * 0.42],
    [w * 0.14, l * 0.3],
    [0, l / 2],
    [-w * 0.14, l * 0.3],
    [-w / 2, l * 0.42],
  ];
  const cos = Math.cos(subject.heading);
  const sin = Math.sin(subject.heading);
  const world = local.map(([x, z]): PlanPoint => [
    cx + x * cos + z * sin,
    cz - x * sin + z * cos,
  ]);
  return `M${pointsAttr(world).replaceAll(" ", "L")}Z`;
}

function ShapeElement({
  subject,
  className,
  ...paint
}: {
  subject: PlanSubject;
  className?: string;
  fill: string;
  fillOpacity?: number;
  stroke: string;
  strokeOpacity?: number;
  strokeWidth: number;
  strokeDasharray?: string;
}) {
  const shape: PlanShape = subject.shape;
  if (subject.layer === "aircraft")
    return <path d={aircraftPath(subject)} className={className} {...paint} />;
  if (shape.kind === "circle")
    return (
      <circle
        cx={shape.center[0]}
        cy={shape.center[1]}
        r={shape.radius}
        className={className}
        {...paint}
      />
    );
  return <polygon points={pointsAttr(shape.ring)} className={className} {...paint} />;
}

/** The legend's ◆ ■ ▲ ○, at a constant size on screen. */
export function StatusGlyph({
  classification,
  x,
  y,
  size,
}: {
  classification: EvidenceClassification;
  x: number;
  y: number;
  size: number;
}) {
  const color = LENS_PALETTE[classification].color;
  const h = size / 2;
  // A dark keyline lets the glyph read on its own fill and on bare ground.
  const halo = {
    stroke: "#14120e",
    strokeWidth: size * 0.32,
    paintOrder: "stroke" as const,
  };
  switch (classification) {
    case "observed":
      return (
        <path
          d={`M${x},${y - h * 1.15}L${x + h * 1.15},${y}L${x},${y + h * 1.15}L${x - h * 1.15},${y}Z`}
          fill={color}
          {...halo}
        />
      );
    case "reported":
      return (
        <rect
          x={x - h * 0.85}
          y={y - h * 0.85}
          width={h * 1.7}
          height={h * 1.7}
          fill={color}
          {...halo}
        />
      );
    case "interpreted":
      return (
        <path
          d={`M${x},${y - h * 1.1}L${x + h},${y + h * 0.75}L${x - h},${y + h * 0.75}Z`}
          fill={color}
          {...halo}
        />
      );
    case "illustrative":
      return (
        <>
          <circle
            cx={x}
            cy={y}
            r={h * 0.8}
            fill="none"
            stroke="#14120e"
            strokeWidth={size * 0.55}
          />
          <circle
            cx={x}
            cy={y}
            r={h * 0.8}
            fill="none"
            stroke={color}
            strokeWidth={size * 0.22}
          />
        </>
      );
  }
}

function subjectLabel(
  subject: PlanSubject,
  state: PlanState,
  snapshotDate: string | null,
) {
  return `${subject.name}, ${subject.category.toLowerCase()}. ${planStatusText(state, snapshotDate)}.`;
}

interface SubjectsLayerProps {
  subjects: readonly PlanSubject[];
  states: ReadonlyMap<string, PlanState>;
  u: number;
  snapshotDate: string | null;
  /** The structure holding the roving tab stop; every other footprint is -1. */
  tabStopId: string | undefined;
  hrefFor: (id: string) => string;
  register: (id: string, node: Focusable | null) => void;
}

/**
 * The footprints. Memoised apart from hover and focus, which only move the
 * overlay: a pointer crossing the plan re-renders a ring, not seventy links.
 */
const SubjectsLayer = memo(function SubjectsLayer({
  subjects,
  states,
  u,
  snapshotDate,
  tabStopId,
  hrefFor,
  register,
}: SubjectsLayerProps) {
  return (
    <>
      {subjects.map((subject) => {
        const state = states.get(subject.id);
        if (state === undefined || state.draw === "hidden") return null;
        const pavement = subject.layer !== "structure" && subject.layer !== "aircraft";
        const lens =
          state.classification === undefined
            ? undefined
            : LENS_PALETTE[state.classification];
        return (
          <a
            key={subject.id}
            ref={(node) => register(subject.id, node)}
            href={hrefFor(subject.id)}
            data-plan-id={subject.id}
            tabIndex={subject.id === tabStopId ? 0 : -1}
            aria-label={subjectLabel(subject, state, snapshotDate)}
            className="site-plan-subject"
          >
            {pavement ? null : (
              // A margin to tap: a guard tower is a few pixels across on a phone.
              <ShapeElement
                subject={subject}
                fill="transparent"
                stroke="transparent"
                strokeWidth={10 * u}
              />
            )}
            {lens === undefined ? (
              <ShapeElement
                subject={subject}
                fill="transparent"
                stroke={GHOST_COLOR}
                strokeOpacity={0.8}
                strokeWidth={u}
                strokeDasharray={dashAttr([2.5, 2.5], u)}
              />
            ) : (
              <ShapeElement
                subject={subject}
                fill={lens.color}
                fillOpacity={pavement ? 0.1 : 0.3}
                stroke={lens.color}
                strokeOpacity={pavement ? 0.5 : 0.95}
                strokeWidth={(pavement ? 1 : 1.25) * u}
                strokeDasharray={dashAttr(lens.dash, u)}
              />
            )}
            {pavement || state.classification === undefined ? null : (
              <StatusGlyph
                classification={state.classification}
                x={subject.center[0]}
                y={subject.center[1]}
                size={7 * u}
              />
            )}
          </a>
        );
      })}
    </>
  );
});

function GridLayer({ u, widthPx }: { u: number; widthPx: number }) {
  // Label every line while they are 64 px apart, every other one below that.
  const every = 100 / u >= 64 ? 1 : 2;
  const font = 9 * u;
  return (
    <g aria-hidden="true" className="site-plan-grid">
      {GRID.eastings.map((line) => (
        <line
          key={`e${line.value}`}
          x1={line.at}
          x2={line.at}
          y1={EXTENT.minZ}
          y2={EXTENT.maxZ}
          strokeWidth={u}
        />
      ))}
      {GRID.northings.map((line) => (
        <line
          key={`n${line.value}`}
          y1={line.at}
          y2={line.at}
          x1={EXTENT.minX}
          x2={EXTENT.maxX}
          strokeWidth={u}
        />
      ))}
      {widthPx < 260
        ? null
        : GRID.eastings
            // Clear of the north arrow's plate in the top-right corner.
            .filter(
              (line) =>
                (line.value / 100) % every === 0 &&
                line.at + 62 * u < EXTENT.maxX - 38 * u,
            )
            .map((line) => (
              <text
                key={`te${line.value}`}
                x={line.at + 3 * u}
                y={EXTENT.minZ + 12 * u}
                fontSize={font}
              >
                {formatGridValue(line.value)} E
              </text>
            ))}
      {widthPx < 260
        ? null
        : GRID.northings
            // Clear of the easting labels along the top and the scale bar.
            .filter(
              (line) =>
                (line.value / 100) % every === 0 &&
                line.at - 12 * u > EXTENT.minZ + 16 * u &&
                line.at < EXTENT.maxZ - 40 * u,
            )
            .map((line) => (
              <text
                key={`tn${line.value}`}
                x={EXTENT.minX + 4 * u}
                y={line.at - 3 * u}
                fontSize={font}
              >
                {formatGridValue(line.value)} N
              </text>
            ))}
    </g>
  );
}

function Furniture({ u }: { u: number }) {
  const font = 9.5 * u;
  const barX = EXTENT.minX + 14 * u;
  const barY = EXTENT.maxZ - 14 * u;
  const quarter = SCALE_M / 4;
  const arrowX = EXTENT.maxX - 22 * u;
  const arrowY = EXTENT.minZ + 18 * u;
  return (
    <g aria-hidden="true" className="site-plan-furniture">
      <rect
        x={barX - 7 * u}
        y={barY - 21 * u}
        width={SCALE_M + 34 * u}
        height={30 * u}
        rx={3 * u}
        className="site-plan-plate"
      />
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          x={barX + i * quarter}
          y={barY - 2.5 * u}
          width={quarter}
          height={5 * u}
          fill={i % 2 === 0 ? "#f1ecdf" : "#14120e"}
          stroke="#f1ecdf"
          strokeWidth={0.75 * u}
        />
      ))}
      <text x={barX} y={barY - 7 * u} fontSize={font}>
        0
      </text>
      <text x={barX + SCALE_M} y={barY - 7 * u} fontSize={font} textAnchor="middle">
        {SCALE_M} m
      </text>

      <rect
        x={arrowX - 13 * u}
        y={arrowY - 13 * u}
        width={26 * u}
        height={44 * u}
        rx={3 * u}
        className="site-plan-plate"
      />
      <path
        d={`M${arrowX},${arrowY - 7 * u}L${arrowX + 5 * u},${arrowY + 7 * u}L${arrowX},${arrowY + 4 * u}L${arrowX - 5 * u},${arrowY + 7 * u}Z`}
        fill="#f1ecdf"
      />
      <text x={arrowX} y={arrowY + 21 * u} fontSize={font} textAnchor="middle">
        N
      </text>
    </g>
  );
}

export function SitePlan({
  snapshotDate,
  evidenceMode,
  selectedId,
  onSelect,
  hrefFor,
  label,
  tone = "panel",
  className,
}: SitePlanProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const pointerRef = useRef<HTMLSpanElement>(null);
  const nodes = useRef(new Map<string, Focusable>());
  const instructionsId = useId();
  const [widthPx, setWidthPx] = useState(INITIAL_WIDTH_PX);
  const [hoveredId, setHoveredId] = useState<string>();
  const [focusedId, setFocusedId] = useState<string>();
  const [coarse] = useState(isCoarsePointer);
  const u = VIEW_W / Math.max(1, widthPx);

  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (svg === null) return;
    const measure = () => {
      const width = svg.getBoundingClientRect().width;
      if (width > 0) setWidthPx(width);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  const states = useMemo(
    () => planStates(snapshotDate, evidenceMode),
    [snapshotDate, evidenceMode],
  );
  const reachable = useMemo(
    () => PLAN_STRUCTURES.filter((subject) => states.get(subject.id)?.draw !== "hidden"),
    [states],
  );

  // The roving tab stop: the selection if it is a reachable structure, else
  // wherever the arrows last left it, else the first structure in reading order.
  const [rovingId, setRovingId] = useState<string>();
  const tabStopId = useMemo(() => {
    const isReachable = (id: string | undefined) =>
      id !== undefined && reachable.some((subject) => subject.id === id);
    if (isReachable(rovingId)) return rovingId;
    if (isReachable(selectedId)) return selectedId;
    return reachable[0]?.id;
  }, [reachable, rovingId, selectedId]);

  useEffect(() => {
    if (selectedId !== undefined) setRovingId(selectedId);
  }, [selectedId]);

  const register = useCallback((id: string, node: Focusable | null) => {
    if (node === null) nodes.current.delete(id);
    else nodes.current.set(id, node);
  }, []);

  const subjectFromEvent = (target: EventTarget | null): string | undefined => {
    if (!(target instanceof Element)) return undefined;
    return target.closest<SVGElement>("[data-plan-id]")?.dataset["planId"];
  };

  const moveFocus = (id: string | undefined) => {
    if (id === undefined) return;
    setRovingId(id);
    nodes.current.get(id)?.focus();
  };

  const onKeyDown = (event: ReactKeyboardEvent<SVGGElement>) => {
    const id = subjectFromEvent(event.target);
    const subject = id === undefined ? undefined : getPlanSubject(id);
    if (subject === undefined) return;
    const direction = ARROW_DIRECTIONS[event.key];
    if (direction !== undefined) {
      event.preventDefault();
      moveFocus(nearestInDirection(subject.center, direction, reachable));
    } else if (event.key === "Home") {
      event.preventDefault();
      moveFocus(reachable[0]?.id);
    } else if (event.key === "End") {
      event.preventDefault();
      moveFocus(reachable[reachable.length - 1]?.id);
    }
  };

  const onClick = (event: ReactMouseEvent<SVGGElement>) => {
    const id = subjectFromEvent(event.target);
    if (id === undefined) return;
    // A modified click is the browser's: a new tab, a new window, a download.
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    if (PLAN_STRUCTURES.some((subject) => subject.id === id)) setRovingId(id);
    onSelect(id);
  };

  const onFocus = (event: ReactFocusEvent<SVGGElement>) =>
    setFocusedId(subjectFromEvent(event.target));
  const onBlur = (event: ReactFocusEvent<SVGGElement>) => {
    if (subjectFromEvent(event.relatedTarget) === undefined) setFocusedId(undefined);
  };

  /** Grid coordinates under the pointer, written straight to the DOM: no render per move. */
  const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    const readout = pointerRef.current;
    const matrix = svg?.getScreenCTM();
    if (!svg || !readout || !matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      matrix.inverse(),
    );
    const grid = localToProjected({ x: point.x, z: point.y });
    readout.textContent = `${formatGridValue(grid.easting)} E · ${formatGridValue(grid.northing)} N`;
    const id = subjectFromEvent(event.target);
    if (id !== hoveredId) setHoveredId(id);
  };
  const onPointerLeave = () => {
    if (pointerRef.current) pointerRef.current.textContent = "";
    setHoveredId(undefined);
  };

  const readoutId = hoveredId ?? focusedId ?? selectedId;
  const readoutSubject = readoutId === undefined ? undefined : getPlanSubject(readoutId);
  const readoutState = readoutId === undefined ? undefined : states.get(readoutId);

  const ring = (id: string | undefined, kind: "selected" | "focus" | "hover") => {
    const subject = id === undefined ? undefined : getPlanSubject(id);
    if (subject === undefined || states.get(subject.id)?.draw === "hidden") return null;
    const width = kind === "hover" ? 1.5 : 2.25;
    return (
      <g
        key={`${kind}-${subject.id}`}
        className={`site-plan-ring site-plan-ring-${kind}`}
      >
        <ShapeElement
          subject={subject}
          fill="none"
          stroke="#14120e"
          strokeOpacity={0.85}
          strokeWidth={(width + 3) * u}
        />
        <ShapeElement
          subject={subject}
          fill="none"
          stroke="currentColor"
          strokeWidth={width * u}
        />
      </g>
    );
  };

  return (
    <div className={cn("site-plan", `site-plan-${tone}`, className)}>
      <p className="site-plan-readout" aria-hidden="true">
        <span className="site-plan-readout-subject">
          {readoutSubject === undefined || readoutState === undefined ? (
            <span className="site-plan-readout-hint">
              {reachable.length === 0
                ? "This evidence mode admits no structure"
                : coarse
                  ? "Tap a footprint"
                  : "Point at a footprint, or Tab into the plan and use the arrow keys"}
            </span>
          ) : (
            <>
              <strong>{readoutSubject.name}</strong> ·{" "}
              {planStatusText(readoutState, snapshotDate)} ·{" "}
              {readoutSubject.dimensions[0].toFixed(0)} ×{" "}
              {readoutSubject.dimensions[1].toFixed(0)} m
            </>
          )}
        </span>
        <span ref={pointerRef} className="site-plan-readout-pointer" />
      </p>
      <p id={instructionsId} className="sr-only">
        Footprints are drawn north up, in reading order. Arrow keys move between
        structures; Home and End go to the first and last; Enter opens the selected one.
      </p>
      <svg
        ref={svgRef}
        viewBox={`${EXTENT.minX} ${EXTENT.minZ} ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label={label}
        aria-describedby={instructionsId}
        className="site-plan-svg"
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
      >
        <GridLayer u={u} widthPx={widthPx} />
        <g onClick={onClick} onKeyDown={onKeyDown} onFocus={onFocus} onBlur={onBlur}>
          <SubjectsLayer
            subjects={PLAN_PAVEMENTS}
            states={states}
            u={u}
            snapshotDate={snapshotDate}
            tabStopId={undefined}
            hrefFor={hrefFor}
            register={register}
          />
          <SubjectsLayer
            subjects={PLAN_STRUCTURES}
            states={states}
            u={u}
            snapshotDate={snapshotDate}
            tabStopId={tabStopId}
            hrefFor={hrefFor}
            register={register}
          />
        </g>
        <g aria-hidden="true" pointerEvents="none">
          {ring(selectedId, "selected")}
          {hoveredId !== selectedId ? ring(hoveredId, "hover") : null}
          {focusedId !== undefined && focusedId !== hoveredId
            ? ring(focusedId, "focus")
            : null}
        </g>
        <Furniture u={u} />
      </svg>
    </div>
  );
}

/** A compact key: the four statuses as the plan draws them, and the ghost outline. */
export function SitePlanKey({
  snapshotDate,
  className,
}: {
  snapshotDate: string | null;
  className?: string;
}) {
  return (
    <ul className={cn("site-plan-key", className)}>
      {EVIDENCE_CLASSIFICATIONS.map((classification) => {
        const palette = LENS_PALETTE[classification];
        return (
          <li key={classification}>
            <svg viewBox="0 0 30 14" aria-hidden="true">
              <rect
                x="1"
                y="2"
                width="28"
                height="10"
                fill={palette.color}
                fillOpacity="0.3"
                stroke={palette.color}
                strokeWidth="1.25"
                strokeDasharray={palette.dash.length ? palette.dash.join(" ") : undefined}
              />
              <StatusGlyph classification={classification} x={15} y={7} size={7} />
            </svg>
            {palette.label}
          </li>
        );
      })}
      {snapshotDate === null ? null : (
        <li>
          <svg viewBox="0 0 30 14" aria-hidden="true">
            <rect
              x="1"
              y="2"
              width="28"
              height="10"
              fill="none"
              stroke={GHOST_COLOR}
              strokeWidth="1"
              strokeDasharray="2.5 2.5"
            />
          </svg>
          Not established by {snapshotDate}
        </li>
      )}
    </ul>
  );
}
