import { useState } from "react";
import { replicationTolerance, type ReplicationReport } from "./blindReplication";
import { exploreThreshold } from "./foundryInstrument";
import { savePacket } from "./StudyPackets";

export function StudyFoundry({ report }: { report: ReplicationReport }) {
  return <Sensitivity key={report.digest} report={report} />;
}

function Sensitivity({ report }: { report: ReplicationReport }) {
  const [threshold, adjust] = useState(replicationTolerance);
  const { data, span, svg } = exploreThreshold(report, threshold);
  return (
    <section className="is-stack is-sheet">
      <h3>Invention foundry · When does the comparison change?</h3>
      <p>
        Widen the interval around zero to see when it includes either point. A positive
        excess means the patterns differed more across tone orders than within them. This
        view runs no simulation and leaves the registered result intact.
      </p>
      <img
        src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)}
        style={{ width: "100%", maxWidth: 800, height: "auto" }}
        alt={`Excess pattern distance at 120 seconds. Primary ${data.primaryExcess}, repeat ${data.repeatExcess} plate radii. The shaded interval extends from −${threshold} to +${threshold}.`}
      />
      <label>
        Exploratory tolerance in plate radii
        <input
          type="range"
          min={0}
          max={span}
          step="any"
          value={threshold}
          aria-valuetext={`Plus or minus ${threshold} plate radii`}
          onChange={(e) => adjust(e.currentTarget.valueAsNumber)}
        />
      </label>
      <div className="is-grid">
        <p>
          <strong>Registered · {data.registeredOutcome}</strong>
          <br />±{data.registeredTolerance} plate radii
        </p>
        <p role="status">
          <strong>Exploratory · {data.exploratory}</strong>
          <br />±{threshold} plate radii
        </p>
      </div>
      <p>
        At {data.boundary} plate radii or above, the interval includes at least one point
        and the pair is inconclusive. Outside the interval, matching signs are consistent
        and opposite signs conflict.
      </p>
      <div className="is-grid">
        <button type="button" onClick={() => adjust(data.boundary)}>
          Inspect exact boundary
        </button>
        <button type="button" onClick={() => adjust(replicationTolerance)}>
          Reset to registered tolerance
        </button>
      </div>
      <small>Source report SHA-256 · {data.reportDigest}</small>
      <button
        type="button"
        onClick={() =>
          savePacket(
            "rain-tolerance-" + data.reportDigest.slice(0, 12) + ".svg",
            svg,
            "image/svg+xml;charset=utf-8",
          )
        }
      >
        Save sensitivity chart as SVG
      </button>
    </section>
  );
}
