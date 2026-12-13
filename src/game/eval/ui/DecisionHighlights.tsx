import { useId, useMemo, useState } from "react";
import type { EpisodeRecords } from "../episodeRecords.js";
import { selectDecisionHighlights } from "../highlights.js";

type HighlightReport = ReturnType<typeof selectDecisionHighlights>;
type Highlight = HighlightReport["items"][number];
type MetricHighlight = Extract<Highlight, { kind: "metric-extreme" }>;

const PAGE_SIZE = 6;
const METRIC_LABEL: Record<MetricHighlight["field"], string> = {
  "accounting.wallLatencyMs": "Round-trip latency",
  "accounting.providerLatencyMs": "Provider latency",
};

function recordedTime(highlight: Highlight): string {
  if (highlight.atSim === null || highlight.timeSource === null)
    return "Simulation time not recorded";
  return `${highlight.timeSource === "execution.actionStart" ? "Execution began" : "Accepted"} at ${highlight.atSim} s of simulation time`;
}

function SelectionEvidence({ highlight }: { highlight: Highlight }) {
  return (
    <details className="text-muted-foreground mt-2 text-xs leading-relaxed">
      <summary className="focus-visible:ring-ring w-fit cursor-pointer rounded-sm underline decoration-dotted underline-offset-2 focus-visible:ring-2 focus-visible:outline-none">
        Selection evidence
      </summary>
      <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
        <dt>Episode</dt>
        <dd className="font-mono break-all">{highlight.episodeId}</dd>
        <dt>Decision</dt>
        <dd className="font-mono">{highlight.sequence}</dd>
        <dt>Observation hash</dt>
        <dd className="font-mono break-all">{highlight.observationHash}</dd>
        <dt>Recorded field</dt>
        <dd className="font-mono break-all">{highlight.field}</dd>
        <dt>Recorded value</dt>
        <dd className="font-mono break-all">
          {String(highlight.value)}
          {highlight.kind === "metric-extreme" ? " ms" : ""}
        </dd>
        <dt>Time field</dt>
        <dd className="font-mono break-all">{highlight.timeSource ?? "not recorded"}</dd>
        {highlight.kind === "metric-extreme" ? (
          <>
            <dt>Known values</dt>
            <dd>{highlight.baseline.sampleCount}</dd>
            <dt>Episode median</dt>
            <dd className="font-mono break-all">{highlight.baseline.median} ms</dd>
            <dt>Q1 / Q3</dt>
            <dd className="font-mono break-all">
              {highlight.baseline.q1} / {highlight.baseline.q3} ms
            </dd>
            <dt>Upper IQR fence</dt>
            <dd className="font-mono break-all">{highlight.baseline.upperFence} ms</dd>
          </>
        ) : null}
      </dl>
      {highlight.kind === "metric-extreme" ? (
        <p className="mt-2">
          Selected by the latency rule below, keeping the largest qualifying value for
          this metric in its selection interval. Equal values keep the earlier sequence.
        </p>
      ) : highlight.kind === "recorded-status" ? (
        <p className="mt-2">
          Selected because this recorded validation status is{" "}
          <span className="font-mono">{highlight.value}</span>. It describes what the
          execution checks recorded.
        </p>
      ) : (
        <p className="mt-2">
          This fact was recorded in an outcome window retained by time alone. It does not
          establish that this decision caused the outcome or identify every event in the
          episode.
        </p>
      )}
    </details>
  );
}

function Method({ report, failures }: { report: HighlightReport; failures: number }) {
  const { policy } = report;
  return (
    <details className="border-border mt-4 border-t pt-3 text-xs leading-relaxed">
      <summary className="focus-visible:ring-ring w-fit cursor-pointer rounded-sm font-medium focus-visible:ring-2 focus-visible:outline-none">
        How highlights are selected
      </summary>
      <div className="text-muted-foreground mt-2 space-y-2">
        <p>
          Latency uses all known values of each metric within its recorded episode as its
          baseline, with at least {policy.minimumSamples} values. A selected value must
          exceed the upper IQR fence, be at least {policy.minimumLatencyMs} ms, and exceed
          the episode median by more than {policy.minimumDeltaMs} ms. The upper fence is
          Q3 + {policy.iqrMultiplier} × (Q3 − Q1).
        </p>
        <p>
          Only the largest qualifying value for each metric in each {policy.bucketSeconds}
          -second simulation-time interval is shown. The intervals organize navigation;
          they do not change the episode baseline. These are fixed browsing rules, not
          significance tests, performance requirements, or a scoring contract. The same
          record may qualify for both latency metrics.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          {report.metrics.map((metric) => (
            <li key={`${metric.episodeId}:${metric.field}`}>
              Episode <span className="font-mono break-all">{metric.episodeId}</span>,{" "}
              {METRIC_LABEL[metric.field]}: {metric.sampleCount} known values,{" "}
              {metric.missingCount} not reported
              {metric.invalidCount ? `, ${metric.invalidCount} invalid` : ""};{" "}
              {metric.eligibleCount} qualifying values, {metric.selectedCount} selected.
              {metric.unlocatedCount
                ? ` ${metric.unlocatedCount} qualifying values have no usable simulation time and are not listed.`
                : ""}
              {metric.baseline === null
                ? ` Fewer than ${policy.minimumSamples} known values; no latency selection.`
                : ""}
            </li>
          ))}
        </ul>
        <p>
          Recorded events list validation statuses other than ordinary execution and
          recorded damage, kills, or death in selected outcome windows. Of{" "}
          {report.outcomes.observedWindowCount} observed windows,{" "}
          {report.outcomes.disjointWindowCount} share no time within each recorded episode
          under the time-only selection; {report.outcomes.selectedWindowCount} of those
          contain one or more listed outcome facts. This is a subset of the record.
          Incomplete windows stay labelled, and a window containing an event does not
          attribute it to a decision.
        </p>
        <p>
          {failures} failed requests remain separate from decision highlights. They do not
          provide a decision observation or a simulation timestamp. Missing metrics and
          confidence stay missing. Selection changes neither a record nor its
          experiment&rsquo;s scoring rule.
        </p>
      </div>
    </details>
  );
}

/** A read-only index into the same validated records as the full trace. */
export function DecisionHighlights({
  records,
  selectedSequence,
  inspectorId,
  onOpen,
}: {
  records: EpisodeRecords;
  selectedSequence: number | null;
  inspectorId: string;
  onOpen: (sequence: number, buttonId: string) => void;
}) {
  const id = useId();
  const report = useMemo(() => selectDecisionHighlights(records), [records]);
  const [shown, setShown] = useState({ records, metrics: PAGE_SIZE, events: PAGE_SIZE });
  const counts =
    shown.records === records ? shown : { metrics: PAGE_SIZE, events: PAGE_SIZE };
  const metrics = report.items.filter((highlight) => highlight.kind === "metric-extreme");
  const events = report.items.filter((highlight) => highlight.kind !== "metric-extreme");

  function list(items: Highlight[], kind: "metrics" | "events") {
    const visible = items.slice(0, counts[kind]);
    return (
      <>
        <p className="text-muted-foreground mt-1 text-xs">
          {visible.length} of {items.length} highlights shown, in decision order.
        </p>
        <ul className="mt-2 space-y-2">
          {visible.map((highlight) => {
            const buttonId = `${id}-${highlight.kind}-${highlight.sequence}-${highlight.field.replaceAll(".", "-")}`;
            const current = selectedSequence === highlight.sequence;
            return (
              <li
                key={highlight.id}
                className="border-border min-w-0 rounded-md border p-3"
              >
                <button
                  type="button"
                  id={buttonId}
                  aria-label={`Inspect highlighted decision ${highlight.sequence}: ${highlight.label}`}
                  aria-controls={current ? inspectorId : undefined}
                  aria-current={current ? "true" : undefined}
                  className="text-foreground hover:bg-accent focus-visible:ring-ring flex w-full cursor-pointer flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-sm text-left text-sm underline decoration-dotted underline-offset-2 focus-visible:ring-2 focus-visible:outline-none"
                  onClick={() => onOpen(highlight.sequence, buttonId)}
                >
                  <strong>{highlight.label}</strong>
                  <span className="font-mono text-xs">
                    Decision {highlight.sequence} ↗
                  </span>
                </button>
                <p className="text-muted-foreground mt-1 text-xs">
                  {recordedTime(highlight)}.
                </p>
                {highlight.kind === "metric-extreme" ? (
                  <p className="mt-1 text-xs">
                    <span className="font-mono">{highlight.value} ms</span> · selection
                    interval {highlight.bucket.startS} to {highlight.bucket.endS} s
                  </p>
                ) : null}
                {highlight.kind === "recorded-outcome" && highlight.window ? (
                  <p className="mt-1 text-xs">
                    Observed outcome window: {highlight.window.startS} to{" "}
                    {highlight.window.endS} s (
                    {highlight.window.complete ? "complete" : "incomplete"}).
                  </p>
                ) : null}
                <SelectionEvidence highlight={highlight} />
              </li>
            );
          })}
        </ul>
        {visible.length < items.length ? (
          <button
            type="button"
            className="border-border hover:bg-accent focus-visible:ring-ring mt-3 cursor-pointer rounded-md border px-3 py-1.5 text-xs focus-visible:ring-2 focus-visible:outline-none"
            onClick={() =>
              setShown({
                records,
                metrics: counts.metrics,
                events: counts.events,
                [kind]: counts[kind] + PAGE_SIZE,
              })
            }
          >
            Show more {kind === "metrics" ? "latency highlights" : "recorded events"}
          </button>
        ) : null}
      </>
    );
  }

  return (
    <section
      aria-label="Recorded highlights"
      className="border-border mt-4 rounded-lg border p-4"
    >
      <h4 className="text-sm font-semibold">Recorded highlights</h4>
      <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
        Inspect selected moments from all {records.decisions.length} validated decisions
        in this file. Each recorded episode has its own latency baseline. Table filters do
        not change this list. Each highlight opens its original record and the decisions
        around it.
      </p>
      <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
        Confidence appears in the inspector only as recorded, with its source. These
        highlights infer no new confidence or reason for a choice.
      </p>
      {report.items.length === 0 ? (
        <p className="mt-3 text-sm">
          No recorded highlights match these browsing rules. The complete decision trace
          remains below.
        </p>
      ) : null}
      <div className="mt-4 grid min-w-0 gap-5 lg:grid-cols-2">
        <div className="min-w-0">
          <h5 className="text-xs font-semibold">Latency outliers</h5>
          {metrics.length ? (
            list(metrics, "metrics")
          ) : (
            <p className="text-muted-foreground mt-2 text-xs">
              No latency outliers meet the sample, spread, and effect-size rules. Missing
              latency stays unavailable.
            </p>
          )}
        </div>
        <div className="min-w-0">
          <h5 className="text-xs font-semibold">Recorded events</h5>
          {events.length ? (
            list(events, "events")
          ) : (
            <p className="text-muted-foreground mt-2 text-xs">
              No recorded validation or outcome events match these rules.
            </p>
          )}
        </div>
      </div>
      <Method report={report} failures={records.failures.length} />
    </section>
  );
}
