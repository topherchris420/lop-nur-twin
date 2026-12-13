import { useState } from "react";
import archive from "virtual:collision-archive";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { EXTERNAL_LINK_PROPS, safeExternalHref } from "@/lib/safeUrl";
import { trialPlan } from "./trials";

const { pairs } = archive;
const plan = trialPlan(pairs);
const best = plan.frontier.at(-1)!;
const ties = pairs.filter((p) => !p.diff && p.old.entry);
const caught = plan.folds.filter((f) => f.result === "seen");
const misses = plan.folds.filter(
  (f) => f.result !== "seen" && plan.changed.includes(f.seed),
);

const periods = pairs[0]!.old.intervals;
const selected = best.readings[0];
const omitted = misses[0];
const late = pairs.find((pair) => pair.seed === omitted?.seed);
function locate(reading: { metric: string; time: number } | undefined) {
  return {
    interval: Math.max(
      0,
      periods.findIndex((p) => p.hour === reading?.time),
    ),
    metric: reading?.metric === "Meals" ? ("meals" as const) : ("insideS" as const),
  };
}

export function TrialStudy({ open }: { open: (id: string) => void }) {
  const [{ interval, metric }, select] = useState(() => locate(selected));
  const period = periods[interval]!;
  const label = metric === "insideS" ? "Seconds inside" : "Meals";
  const count = pairs.filter(
    (p) => p.old.intervals[interval]![metric] !== p.repaired.intervals[interval]![metric],
  ).length;
  return (
    <section className="cl-study" id="study" aria-labelledby="study-title">
      <div className="cl-code">R.A.I.N. Lab &nbsp; / &nbsp; Matched research flies</div>
      <h2 id="study-title">What did the meal count miss?</h2>
      <div className="cl-prose">
        <p>
          These {pairs.length} pairs ran for {periods.at(-1)!.hour} simulated hours each
          with the old and repaired physics. {pairs.filter((p) => p.old.entry).length}{" "}
          flies entered buildings before the repair and{" "}
          {pairs.filter((p) => p.repaired.entry).length} after. Seeds{" "}
          {ties.map((p) => p.seed).join(" and ")} ended with identical meal totals despite
          getting trapped in the old run.
        </p>
        <p>
          R.A.I.N. searched for the fewest readings that distinguish every pair with a
          recorded difference. It compared meals and seconds inside a solid in each
          interval. The earliest complete plan uses{" "}
          {best.readings
            .map(
              (r) =>
                r.metric.toLowerCase() + " for the interval ending at hour " + r.time,
            )
            .join(", ")}
          .
        </p>
      </div>
      <div className="cl-trial-head">
        <label>
          Compare
          <select
            value={metric}
            onChange={(e) =>
              select({
                interval,
                metric: e.target.value === "meals" ? "meals" : "insideS",
              })
            }
          >
            <option value="insideS">Seconds inside</option>
            <option value="meals">Meals</option>
          </select>
        </label>
        <label>
          Hours {periods[interval - 1]?.hour ?? 0}–{period.hour}
          <input
            type="range"
            min="0"
            max={periods.length - 1}
            value={interval}
            aria-label="Trial interval"
            aria-valuetext={`Ending at hour ${period.hour}`}
            onChange={(e) => select({ metric, interval: e.target.valueAsNumber })}
          />
        </label>
        <strong role="status">
          {count} of {pairs.length} pairs differ
        </strong>
      </div>
      {late?.old.entry &&
        omitted?.readings.length === 1 &&
        best.readings.length === 1 && (
          <div className="cl-compare">
            <span role="status">
              Seed {late.seed} first entered at hour {late.old.entry.hour.toFixed(2)}.
              <br />
              {label} in this interval · old{" "}
              <strong>
                {late.old.intervals[interval]![metric].toLocaleString("en-US")}
              </strong>{" "}
              · repaired{" "}
              <strong>
                {late.repaired.intervals[interval]![metric].toLocaleString("en-US")}
              </strong>
            </span>
            {[
              { label: "With all seeds", reading: selected! },
              { label: "Without " + late.seed, reading: omitted.readings[0]! },
            ].map(({ label, reading }) => {
              const choice = locate(reading);
              return (
                <button
                  key={label}
                  aria-pressed={choice.interval === interval && choice.metric === metric}
                  onClick={() => select(choice)}
                >
                  {label} · {periods[choice.interval - 1]?.hour ?? 0}–{reading.time} h
                </button>
              );
            })}
          </div>
        )}
      <ScrollRegion label="Paired trial measurements" className="cl-table">
        <table>
          <caption>
            Bars mark intervals where the two runs differ. The vertical line marks the
            selected interval. Select a building to test its walls.
          </caption>
          <thead>
            <tr>
              <th scope="col">Seed</th>
              <th scope="col">All intervals →</th>
              <th scope="col">{label} · old</th>
              <th scope="col">{label} · repaired</th>
              <th scope="col">Total meals · old → repaired</th>
              <th scope="col">Building entered · old</th>
            </tr>
          </thead>
          <tbody>
            {pairs.map(({ seed, old, repaired }) => {
              const current = old.intervals[interval]![metric],
                after = repaired.intervals[interval]![metric];
              return (
                <tr key={seed} className={current === after ? "" : "cl-changed"}>
                  <th scope="row">{seed}</th>
                  <td>
                    <div className="cl-strip" aria-hidden="true">
                      {old.intervals.map((p, i) => (
                        <i
                          key={p.hour}
                          data-diff={p[metric] !== repaired.intervals[i]![metric]}
                          data-picked={interval === i}
                        />
                      ))}
                    </div>
                  </td>
                  <td>{current}</td>
                  <td>{after}</td>
                  <td>
                    {old.meals} → {repaired.meals}
                  </td>
                  <td>
                    {old.entry ? (
                      <button
                        onClick={() =>
                          open(old.entry!.building.slice("building ".length))
                        }
                      >
                        {old.entry.building.slice("building ".length)} ↑
                      </button>
                    ) : (
                      "None"
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </ScrollRegion>
      <h3>Does the plan work on a seed it never saw?</h3>
      <p>
        R.A.I.N. left one pair out, selected a new plan on the others, then tested the
        omitted pair. It caught {caught.length} of {plan.changed.length} pairs with a
        difference.{" "}
        {misses.map((f) => (
          <span key={f.seed}>
            Without seed {f.seed}, the plan chose{" "}
            {f.readings
              .map((r) => r.metric.toLowerCase() + " at hour " + r.time)
              .join(", ")}{" "}
            and missed that pair.{" "}
          </span>
        ))}
        This is a retrospective check. A new experiment would need to fix its measurement
        schedule in advance.
      </p>
      <p>
        <a
          {...EXTERNAL_LINK_PROPS}
          href={safeExternalHref(
            "https://github.com/topherchris420/lop-nur-twin/tree/main/docs/benchmarks/echo-collision/2026-11-03/flies",
          )}
        >
          Paired trial records
        </a>{" "}
        · <a href={`/guide?tick=${archive.exitTick}`}>ECHO’s own exit record</a>
      </p>
    </section>
  );
}
