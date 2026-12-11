import { useMemo, useState } from "react";
import { TEST_SEEDS } from "./model";
import type { PulseRule } from "./pairedReplay";
import { sweep } from "./sweep";
import { REPLAY_BYTES, verifyReplay } from "./verifyReplay";

export function ReplayTools({
  threshold,
  open,
}: {
  threshold: number;
  open: (seed: number, rule: PulseRule) => void;
}) {
  const [rule, setRule] = useState<PulseRule>("pulse");
  const groups = useMemo(() => sweep(rule, threshold), [rule, threshold]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [verified, setVerified] = useState<ReturnType<typeof verifyReplay> | null>(null);
  async function check(file: File) {
    setVerified(null);
    setBusy(true);
    setError("");
    try {
      const bytes = new Uint8Array(await file.slice(0, REPLAY_BYTES + 1).arrayBuffer());
      setVerified(verifyReplay(bytes));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read the file");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="rr-panel" aria-labelledby="rr-all">
        <p className="rr-kicker">04 / Explore the full set</p>
        <h2 id="rr-all">How often does a pulse change the outcome?</h2>
        <p>
          Compare all {TEST_SEEDS.length} held-out trials. Each pair starts at the same
          checkpoint. Choose a group to inspect its trials.
        </p>
        <div className="rr-actions" role="group" aria-label="Rule for all trials">
          <button
            type="button"
            aria-pressed={rule === "pulse"}
            onClick={() => setRule("pulse")}
          >
            Always pulse
          </button>
          <button
            type="button"
            aria-pressed={rule === "feedback"}
            onClick={() => setRule("feedback")}
          >
            Decoder decides
          </button>
        </div>
        <div className="rr-groups" key={rule}>
          {groups.map((g) => (
            <details key={g.key}>
              <summary>
                {g.label}{" "}
                <strong>
                  {g.seeds.length} / {TEST_SEEDS.length}
                </strong>
                <meter
                  aria-label={g.label}
                  min={0}
                  max={TEST_SEEDS.length}
                  value={g.seeds.length}
                />
              </summary>
              <div className="rr-actions">
                {g.seeds.map((s) => (
                  <button
                    type="button"
                    key={s}
                    aria-label={`Open trial ${s}`}
                    onClick={() => open(s, rule)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </details>
          ))}
        </div>
        <p>
          Timing refers to the first escape within 32 ticks. Two trials can have the same
          outcome and different traces. A withheld pulse leaves both runs untreated.
        </p>
      </section>
      <section className="rr-panel" aria-labelledby="rr-verify">
        <p className="rr-kicker">05 / Verify a replay</p>
        <h2 id="rr-verify">Does the file reproduce?</h2>
        <p>
          Choose a downloaded replay to refit the decoder and check each sample in this
          browser. The file stays on your device. A match confirms that this model
          reproduces the data. It cannot establish who made the file.
        </p>
        <label htmlFor="rr-upload">Paired replay (JSON, up to 64 KiB)</label>
        <input
          id="rr-upload"
          type="file"
          accept=".json,application/json"
          disabled={busy}
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (file) void check(file);
          }}
        />
        <div role="status">
          {busy && <p>Recomputing both runs…</p>}
          {error && <p>Could not verify. {error}.</p>}
          {verified && (
            <p>
              Verified trial {verified.seed} ({verified.rule}). All three traces, decoder
              and outcomes match.
            </p>
          )}
        </div>
        {verified && (
          <button type="button" onClick={() => open(verified.seed, verified.rule)}>
            View verified pair
          </button>
        )}
      </section>
    </>
  );
}
