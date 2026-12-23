import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  ScanLine,
  Upload,
} from "lucide-react";
import { EXTERNAL_LINK_PROPS, safeExternalHref } from "@/lib/safeUrl";
import archive from "virtual:collision-archive";
import { Plate } from "./Plate";
import { TrialStudy } from "./TrialStudy";
import {
  CASES,
  DENSITIES,
  MAX_REPORT_BYTES,
  firstFinding,
  replay,
  report,
  scan,
  type Scan,
  type Scenario,
} from "./probes";
import "./collision.css";
import { titlePage } from "@/lib/pageMeta";

type Search = {
  site: string | undefined;
  mode: string | undefined;
  density: number | undefined;
  probe: number | undefined;
};
const labels: Record<Scenario, string> = {
  boundary: "At the wall",
  approach: "1.5 mm back",
  exit: "From inside",
};

function explain(run: Scan, index: number) {
  const s = run.stations[index]!.result;
  if (!s)
    return [
      "Probe excluded",
      "The endpoints do not bracket one usable wall crossing. This point contributes to neither score.",
    ];
  if (s.sweepError)
    return [
      "Check the sweep",
      "The movement query disagrees with the start and end occupancy. Export this case for review.",
    ];
  if (s.startInside)
    return [
      "The sweep lets it out.",
      s.rayError
        ? "A ray sees the wall in either direction. Stopping here would trap a body that started inside."
        : "Both rules let a body that started inside leave the solid.",
    ];
  if (s.rayError)
    return [
      "The ray missed the wall.",
      "The start counts as outside, but the ray sees no wall ahead. The sweep checks just inside the step and stops the crossing.",
    ];
  return [
    "Both stop the step.",
    run.scenario === "approach"
      ? "Moving the start back puts open space in front of the ray. Try the same point at the wall."
      : "The ray sees the surface here. Jump to a disagreement to see where rounding changes its answer.",
  ];
}

function Inspector({
  run,
  index,
  pick,
}: {
  run: Scan;
  index: number;
  pick: (i: number) => void;
}) {
  const { stations } = run;
  const { edge, result } = stations[index]!;
  const [title, body] = explain(run, index);
  const delta = stations
    .map((s, i) => (s.result && (s.result.rayError || s.result.sweepError) ? i : -1))
    .filter((i) => i >= 0);
  const next = delta.find((i) => i > index) ?? delta[0];
  return (
    <section className="cl-inspector" aria-label="Inspect a probe">
      <div className="cl-pager">
        <span className="cl-code">
          Wall {edge + 1} · Probe {index + 1} / {stations.length}
        </span>
        <div>
          <button
            aria-label="Previous probe"
            onClick={() => pick((index + stations.length - 1) % stations.length)}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            aria-label="Next probe"
            onClick={() => pick((index + 1) % stations.length)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <input
        type="range"
        aria-label="Probe number"
        min="1"
        max={stations.length}
        value={index + 1}
        onChange={(e) => pick(e.target.valueAsNumber - 1)}
      />
      <div role="status" aria-atomic="true">
        <h2>{title}</h2>
        <p>{body}</p>
        {result && (
          <dl className="cl-decisions">
            <div>
              <dt>Start → end of proposed step</dt>
              <dd>{result.startInside ? "In → out" : "Out → in"}</dd>
            </div>
            <div>
              <dt>Ray only</dt>
              <dd className={result.rayError ? "cl-warn" : ""}>
                {result.rayM === null ? "Allow" : "Stop"}
              </dd>
            </div>
            <div>
              <dt>Movement sweep</dt>
              <dd className={result.sweepError ? "cl-warn" : ""}>
                {result.sweepM === null ? "Allow" : "Stop"}
              </dd>
            </div>
          </dl>
        )}
      </div>
      <button
        className="cl-primary"
        disabled={next === undefined || next === index}
        onClick={() => {
          if (next !== undefined) pick(next);
        }}
      >
        {next === undefined
          ? "No disagreements"
          : next === index
            ? "Only disagreement"
            : "Next disagreement"}
        <ArrowRight size={18} />
      </button>
    </section>
  );
}

function save(run: Scan) {
  const url = URL.createObjectURL(
    new Blob([report(archive, run)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `echo-${run.building}-${run.scenario}-${run.density}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function CollisionLab({
  search,
  update,
}: {
  search: Search;
  update: (next: Search) => void;
}) {
  const [message, setMessage] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const start = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titlePage("/collision-lab");
  }, []);
  const site =
    archive.sites.find((s) => s.id === search.site) ??
    archive.sites.find((s) => s.id === archive.echo)!;
  const scenario = CASES.find((s) => s === search.mode) ?? "boundary";
  const density = DENSITIES.find((d) => d === search.density) ?? 31;
  const run = useMemo(() => scan(site, scenario, density), [site, scenario, density]);
  const index =
    search.probe && search.probe <= run.stations.length
      ? search.probe - 1
      : firstFinding(run);
  function change(overrides: Partial<Search>) {
    setMessage("");
    update({ site: site.id, mode: scenario, density, probe: undefined, ...overrides });
  }
  async function check(file: File) {
    try {
      const checked = file.size <= MAX_REPORT_BYTES && replay(archive, await file.text());
      if (!checked) {
        setMessage(
          "Could not reproduce this file. Use an unchanged JSON download from the same lab version.",
        );
        return;
      }
      change({
        site: checked.building,
        mode: checked.scenario,
        density: checked.density,
      });
      setMessage(
        `Recomputed all ${checked.stations.length} probes. The full JSON matches.`,
      );
    } catch {
      setMessage("Unable to read this file.");
    }
  }
  return (
    <main data-document="light" className="cl-page">
      <div className="cl-wrap">
        <nav aria-label="Collision lab">
          <a href={`/guide?tick=${archive.exitTick}`}>
            <ArrowLeft size={17} /> Field guide
          </a>
          <span className="cl-code">
            <ScanLine size={18} /> ECHO / Collision lab
          </span>
          <a href="#study">Paired trials ↓</a>
        </nav>
        <header>
          <div>
            <div className="cl-code">Bethesda &nbsp; / &nbsp; Simulation experiment</div>
            <h1 ref={start} tabIndex={-1}>
              The <em>wall</em> test
            </h1>
          </div>
          <p>
            A digital fly got trapped inside a building. Test a 3 mm step on its walls and
            see why a ray can miss a collision. These are new probes on archived
            footprints.
          </p>
        </header>
        <div className="cl-controls">
          <label>
            Footprint
            <select value={site.id} onChange={(e) => change({ site: e.target.value })}>
              {archive.sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id === archive.echo ? "ECHO · " : ""}
                  {s.id}
                </option>
              ))}
            </select>
          </label>
          <label>
            Probes per wall
            <select
              value={density}
              onChange={(e) => change({ density: Number(e.target.value) })}
            >
              {DENSITIES.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <div role="group" aria-label="Step starting position">
            {CASES.map((c) => (
              <button
                key={c}
                aria-pressed={c === scenario}
                onClick={() => change({ mode: c, probe: index + 1 })}
              >
                {labels[c]}
              </button>
            ))}
          </div>
        </div>
        <div className="cl-bench">
          <figure>
            <div className="cl-tally" aria-live="polite">
              <div>
                <b>{run.tested}</b> tested
              </div>
              <div>
                <b>{run.rayErrors}</b> ray errors
              </div>
              <div>
                <b>{run.sweepErrors}</b> sweep errors
              </div>
            </div>
            <Plate
              site={site}
              run={run}
              index={index}
              onPick={(i) => change({ probe: i + 1 })}
            />
            <figcaption>
              <span>
                <i>●</i> Both correct
              </span>
              <span>
                <i>◆</i> Ray error
              </span>
              {!!run.sweepErrors && (
                <span>
                  <i style={{ color: "#ff6784" }}>◆</i> Sweep error
                </span>
              )}
              {!!run.skipped && <span>Excluded {run.skipped}</span>}
              <a
                {...EXTERNAL_LINK_PROPS}
                href={safeExternalHref("https://www.openstreetmap.org/copyright")}
              >
                {archive.sources.attribution}
              </a>
            </figcaption>
          </figure>
          <Inspector run={run} index={index} pick={(i) => change({ probe: i + 1 })} />
        </div>
        <div className="cl-files">
          <button onClick={() => save(run)}>
            <Download size={17} />
            Save probe data
          </button>
          <button onClick={() => picker.current?.click()}>
            <Upload size={17} />
            Verify a file
          </button>
          <input
            hidden
            type="file"
            ref={picker}
            accept=".json"
            aria-label="Verify probe data"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void check(file);
            }}
          />
          <span role="status">{message}</span>
          <details>
            <summary>How the test works</summary>
            <p>
              Each dot tests a perpendicular move across an isolated section of one mapped
              wall. The depth of the diagram is schematic. The solid’s occupancy at both
              ends defines the expected decision. An incoming step must stop and an
              outgoing step must be free to leave.
            </p>
            <p>
              At the boundary we bisect to the last outside position. “1.5 mm back” moves
              the start away from that wall. “From inside” reverses the direction. Compare
              the same probe across all three. The movement sweep checks occupancy one
              micrometre ahead. A ray by itself only checks for a surface hit.
            </p>
            <p>
              These are tests of two decision rules. They omit corners, roofs, terrain,
              neighboring objects, landing and flight control. No claim about real
              buildings or the exact path of ECHO follows. More probes increase sampling
              density. They do not change the physics.
            </p>
            <p>
              Save a scan to keep the exact numeric inputs, results and source digests.
              Verification repeats the scan locally and checks every byte. A match
              establishes reproducibility in this build, not authorship. The address bar
              preserves your selected probe.
            </p>
            <p>
              Inspired by SRI’s{" "}
              <a
                {...EXTERNAL_LINK_PROPS}
                href={safeExternalHref("https://www.sri.com/fcd_technology/makesim/")}
              >
                Makesim
              </a>{" "}
              and{" "}
              <a
                {...EXTERNAL_LINK_PROPS}
                href={safeExternalHref(
                  "https://www.sri.com/fcd_technology/iiot-system-analytics/",
                )}
              >
                MOXI
              </a>
              . Independent implementation.
            </p>
          </details>
        </div>
        <TrialStudy
          open={(id) => {
            change({ site: id, mode: "boundary" });
            start.current?.focus();
            start.current?.scrollIntoView({ block: "start" });
          }}
        />
      </div>
    </main>
  );
}
