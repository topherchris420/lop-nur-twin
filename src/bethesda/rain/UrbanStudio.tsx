import { useId, useMemo, useState } from "react";
import { EXTERNAL_LINK_PROPS, safeExternalHref } from "../../lib/safeUrl";
import {
  cubicFeet,
  drawStudio,
  squareMetres,
  edges,
  maxBytes,
  readScreen,
  siteFrame,
  wayId,
  type Edge,
  type Plate,
  type Screen,
} from "./urban";
import sample from "./urban-example.json" with { type: "json" };
import "./urban.css";

const example = readScreen(JSON.stringify(sample));
type Study = ReturnType<typeof siteFrame>;
type Exhibit = { study: Study; plate: Plate; entry: Edge; trees: boolean };

function Source({ s }: { s: Screen }) {
  const id = wayId(s.source);
  return (
    <p className="os-note">
      {id ? (
        <>
          <a
            href={safeExternalHref("https://www.openstreetmap.org/way/" + id)}
            {...EXTERNAL_LINK_PROPS}
          >
            Way {id}
          </a>
          {" · "}
          <a
            href={safeExternalHref("https://www.openstreetmap.org/copyright")}
            {...EXTERNAL_LINK_PROPS}
          >
            © OpenStreetMap contributors
          </a>
          {" · "}
          <a
            href={safeExternalHref("https://opendatacommons.org/licenses/odbl/1-0/")}
            {...EXTERNAL_LINK_PROPS}
          >
            ODbL 1.0
          </a>
        </>
      ) : (
        "User outline · unverified"
      )}
    </p>
  );
}

const number = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

function CityLink({ s }: { s: Screen | null }) {
  const id = s && wayId(s.source);
  // Only these public tour stops have a reciprocal city view.
  const stop =
    id && ["48110941", "48102054", "52299330"].includes(id) ? "?lot=" + id : "";
  return (
    <a
      href={safeExternalHref("https://phaseroot.vercel.app/city" + stop)}
      {...EXTERNAL_LINK_PROPS}
    >
      Mannahatta × OpenCities
    </a>
  );
}

function Screening({ s, imported }: { s: Screen; imported: boolean }) {
  return (
    <section className="urban-screen">
      <h4>
        {imported ? "Imported screening · unverified" : "Mannahatta · example screening"}
      </h4>
      <dl className="rc-values">
        <div>
          <dt>Lot area</dt>
          <dd>{squareMetres(s.areaM2)} m²</dd>
        </div>
        <div>
          <dt>Rain</dt>
          <dd>{number(s.rainIn)} in</dd>
        </div>
        <div>
          <dt>Asphalt runoff</dt>
          <dd>{cubicFeet(s, s.baselineFt3)} ft³</dd>
        </div>
      </dl>
      <p>
        Central estimates of runoff kept out under the same storm, one intervention at a
        time.
      </p>
      <dl className="urban-options">
        <div>
          <dt>Rain garden · {s.garden.percent}% of lot</dt>
          <dd>{cubicFeet(s, s.garden.retainedFt3)} ft³</dd>
        </div>
        <div>
          <dt>Permeable paving · {s.paving.percent}%</dt>
          <dd>{cubicFeet(s, s.paving.retainedFt3)} ft³</dd>
        </div>
      </dl>
      <p className="os-note">
        The model assumes asphalt across the lot. No field verification. Never add these
        values. No estimate covers a particular layout, tree cover or a combined design.
      </p>
    </section>
  );
}

const points = (ring: Screen["corners"]) => ring.map(([x, y]) => x + "," + y).join(" ");

/** All geometry is local to this figure. Trees are a symbolic line, never a count. */
function Plan({ study, plate, trees }: { study: Study; plate?: Plate; trees: boolean }) {
  const id = useId();
  const outline = points(study.ring);
  const unit = 10 ** Math.floor(Math.log10(90 / study.scale));
  return (
    <svg
      viewBox="0 0 400 260"
      role="img"
      aria-label={
        plate
          ? plate.proposal + (trees ? " With a conceptual tree border." : "")
          : "Outlined site, north up"
      }
    >
      <defs>
        <pattern id={id + "paper"} width={16} height={16} patternUnits="userSpaceOnUse">
          <path d="M16 0H0V16" fill="none" stroke="#d7dcd4" strokeWidth="1" />
        </pattern>
        <pattern id={id + "brick"} width={16} height={10} patternUnits="userSpaceOnUse">
          <rect width="16" height="10" fill="#90c0c2" />
          <path
            d="M0 0H16M0 5H16M4 0V5M12 5V10"
            fill="none"
            stroke="#17566c"
            strokeWidth="1.2"
          />
        </pattern>
        <pattern id={id + "plant"} width={10} height={10} patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="#c5d288" />
          <path d="M-5 5L5 -5M0 10L10 0M5 15L15 5" stroke="#365c36" strokeWidth="1.8" />
        </pattern>
      </defs>
      <rect width="400" height="260" fill={"url(#" + id + "paper)"} />
      <polygon points={outline} fill="#d9d5c8" />
      {plate?.garden.map((part, i) => (
        <polygon key={i} points={points(part)} fill={"url(#" + id + "plant)"} />
      ))}
      {plate?.paving.map((part, i) => (
        <polygon key={i} points={points(part)} fill={"url(#" + id + "brick)"} />
      ))}
      <polygon points={outline} fill="none" stroke="#162e35" strokeWidth="1.8" />
      {trees && (
        <g strokeDasharray="0.1 32" strokeLinecap="round" fill="none" stroke="#244d34">
          <polygon points={outline} strokeWidth="18" />
          <polygon points={outline} stroke="#8ab174" strokeWidth="15" />
          <polygon points={outline} strokeWidth="3.5" />
        </g>
      )}
      <g fill="#1e5466" fontSize="12" fontWeight="bold">
        <text x="20" y="23" textAnchor="middle">
          N
        </text>
        <path d="M20 29L13 48L20 44L27 48Z" />
        <path
          d={"M15 242v5h" + unit * study.scale + "v-5"}
          fill="none"
          stroke="#1e5466"
          strokeWidth="2"
        />
        <text x="15" y="238">
          {unit} m
        </text>
      </g>
    </svg>
  );
}

function Drawing({ item, s }: { item: Exhibit; s: Screen }) {
  const { plate, entry, trees } = item;
  return (
    <figure className="rc-plate">
      <figcaption>
        {plate.name} · Concept · {entry} entry
      </figcaption>
      <Plan {...item} />
      <h5>{plate.title}</h5>
      <p>{plate.proposal}</p>
      <p className="urban-key">
        {plate.garden.length > 0 && "Hatching = rain garden. "}
        {plate.paving.length > 0 && "Bricks = permeable paving. "}
        {trees && "Circles = possible trees. "}
        No siting or capacity check.
      </p>
      <p>
        <b>{plate.reviewer}</b> · {plate.objection}
      </p>
      <Source s={s} />
    </figure>
  );
}

export function DesignTable({
  s,
  imported,
  end,
}: {
  s: Screen;
  imported: boolean;
  end: () => void;
}) {
  const [entry, place] = useState<Edge>("North");
  const [trees, plant] = useState(s.trees);
  const [seat, select] = useState(0);
  const [wall, hang] = useState<Exhibit[]>([]);
  const study = useMemo(() => drawStudio(s, entry), [s, entry]);
  const plate = study.plates[seat]!;
  const item = { study, plate, entry, trees };
  const pinned = wall.some(
    (x) => x.plate.name === plate.name && x.entry === entry && x.trees === trees,
  );
  return (
    <>
      <div className="os-columns">
        <section>
          <span className="rc-kicker">Urban Studio · Scripted concepts</span>
          <h3>{imported ? "Your lot" : "Half Street SW, DC"}</h3>
          <p>
            Assume an entrance and see how the four proposals move. The sketches share one
            outline. Field conditions remain unknown.
          </p>
          <h4>Assumed entrance</h4>
          <div role="group" className="rc-choose" aria-label="Assumed entrance">
            {edges.map((e) => (
              <button key={e} aria-pressed={entry === e} onClick={() => place(e)}>
                {e}
              </button>
            ))}
          </div>
          <label className="urban-trees">
            <input
              type="checkbox"
              checked={trees}
              onChange={(event) => plant(event.target.checked)}
            />
            Sketch a tree border
          </label>
          <Screening s={s} imported={imported} />
          <p className="os-note">
            Explore the city in <CityLink s={s} />. Only a supported public stop ID
            travels with the link.
          </p>
          <button className="rc-link" onClick={end}>
            End this round and clear the exhibit
          </button>
        </section>
        <section>
          <div className="rc-choose" role="group" aria-label="Scripted perspectives">
            {study.plates.map((p, i) => (
              <button key={p.name} aria-pressed={seat === i} onClick={() => select(i)}>
                {p.name}
              </button>
            ))}
          </div>
          <div aria-live="polite">
            <Drawing item={item} s={s} />
          </div>
          <div className="rc-choose">
            <button
              className="os-primary"
              disabled={pinned}
              onClick={() =>
                hang([...wall.filter((x) => x.plate.name !== plate.name), item])
              }
            >
              {pinned
                ? "On exhibit"
                : wall.some((x) => x.plate.name === plate.name)
                  ? "Replace this sketch"
                  : "Pin this sketch"}
            </button>
            <button
              onClick={() => hang(study.plates.map((p) => ({ ...item, plate: p })))}
            >
              Exhibit all four
            </button>
          </div>
          <p role="status">
            Exhibit below · {wall.length} of 4 pinned. One sketch per person. Pinning all
            replaces this exhibit.
          </p>
        </section>
      </div>
      {wall.length > 0 && (
        <section className="urban-wall">
          <h4>Local exhibit · Speculative designs · Scripted</h4>
          <div className="os-columns">
            {wall.map((x) => (
              <Drawing key={x.plate.name} item={x} s={s} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export default function UrbanStudio() {
  const [site, setSite] = useState<Screen | null>(example);
  const [started, start] = useState(false);
  const [busy, read] = useState(false);
  async function choose(file: File) {
    read(true);
    setSite(null);
    try {
      if (file.size <= maxBytes) setSite(readScreen(await file.text()));
    } catch {
      setSite(null);
    } finally {
      read(false);
    }
  }
  return (
    <div className="urban">
      {started && site ? (
        <DesignTable
          s={site}
          imported={site !== example}
          end={() => {
            start(false);
            setSite(example);
          }}
        />
      ) : (
        <div className="os-columns">
          <section>
            <span className="rc-kicker">R.A.I.N. Urban Studio · Mannahatta</span>
            <h3>One lot, four proposals.</h3>
            <p className="rc-deck">
              Explore a neighborhood in <CityLink s={site} />. Bring back a screening
              file, or use the example here.
            </p>
            <p>
              James, Jasmine, Luca and Elena trade drawings and challenges in a scripted
              round. No model runs. Your file stays in this tab and out of the research
              archive.
            </p>
            <label className="urban-file">
              Load a Mannahatta JSON file (up to 8 KiB)
              <input
                type="file"
                disabled={busy}
                accept=".json,application/json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void choose(file);
                }}
              />
            </label>
            <div className="rc-choose">
              <button
                className="os-primary"
                disabled={!site || busy}
                onClick={() => start(true)}
              >
                Start design round
              </button>
              <button
                disabled={busy || site === example}
                onClick={() => setSite(example)}
              >
                Use example
              </button>
            </div>
            <p role="status">
              {busy
                ? "Reading locally…"
                : !site
                  ? "Could not open that screening. Check the file or load the example."
                  : site === example
                    ? "Example ready."
                    : "Imported outline ready. Source and results unverified."}
            </p>
            <p className="os-note">
              End the round, choose New session or close Open Studio to clear your work.
              Links open a new tab without sending your corners.
            </p>
          </section>
          {site && (
            <aside>
              <figure className="rc-plate">
                <figcaption>
                  {site === example ? "Half Street SW, DC" : "Imported"} · Shared outline
                </figcaption>
                <Plan study={siteFrame(site)} trees={false} />
                <Source s={site} />
              </figure>
              <Screening s={site} imported={site !== example} />
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
