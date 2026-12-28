import { useRef, useState } from "react";
import sample from "../../../docs/interop/noca-audit-v1/fixtures/synthetic-summary.json" with { type: "json" };
import {
  CATEGORY_KEYS,
  inspectReceipt,
  MAX_RECEIPT_BYTES,
  type NocaReceipt,
} from "../../rain/noca/receipt";

const labels = {
  model_requests: "Model request events",
  model_responses: "Model response events",
  model_errors: "Model error events",
  model_retries: "Model retry events",
  tools_started: "Tool-start events",
  tools_finished: "Tool-finish events",
  tool_errors: "Tool error events",
  tool_validation_errors: "Tool validation error events",
  other_audit: "Unclassified audit events",
  non_audit: "Other task events",
};
type Selection = { receipt: NocaReceipt; synthetic: boolean };

export default function NocaAudit() {
  const [selection, setSelection] = useState<Selection | null>(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const generation = useRef(0);

  function reset() {
    ++generation.current;
    setSelection(null);
    setDraft("");
    setError("");
  }
  function inspect(text: string, synthetic = false) {
    setSelection(null);
    setError("");
    setDraft("");
    try {
      setSelection({ receipt: inspectReceipt(text), synthetic });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to inspect receipt.");
    }
  }
  async function read(file: File | undefined) {
    if (!file) return;
    reset();
    const token = generation.current;
    if (file.size > MAX_RECEIPT_BYTES) {
      setError("Receipt exceeds 16 KiB.");
      return;
    }
    try {
      const text = await file.text();
      if (token === generation.current) inspect(text);
    } catch {
      if (token === generation.current) setError("Unable to read receipt.");
    }
  }
  const receipt = selection?.receipt;
  return (
    <section className="os-columns">
      <div>
        <span className="rc-kicker">External computer-use research · Offline</span>
        <h3>NOCA audit desk</h3>
        <p className="rc-deck">
          Inspect a count-only receipt from James without giving the Lab access to a
          computer.
        </p>
        <p>
          NOCA uses separate target machines and agent sandboxes. This desk does not
          install, launch or replay NOCA, contact a model, or authorize a task. Raw
          prompts, screenshots, actions, filenames and outputs should stay private in
          their original workspace.
        </p>
        <p>
          In James's Lab Evidence panel, summarize one exported NOCA events page and copy
          its receipt. The receipt may still be linked to its original bytes; it is not an
          anonymization guarantee.
        </p>
        <button
          className="rc-link"
          onClick={() => {
            reset();
            inspect(JSON.stringify(sample), true);
          }}
        >
          Inspect synthetic example →
        </button>
        <div className="rc-item">
          <label htmlFor="noca-receipt-file">
            Choose a count-only JSON receipt (16 KiB maximum)
          </label>
          <input
            id="noca-receipt-file"
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              const selected = e.currentTarget.files?.[0];
              e.currentTarget.value = "";
              void read(selected);
            }}
          />
        </div>
        <div className="rc-item">
          <label htmlFor="noca-receipt-paste">
            Or paste the receipt JSON, not the original NOCA event log
          </label>
          <textarea
            id="noca-receipt-paste"
            value={draft}
            maxLength={MAX_RECEIPT_BYTES}
            onChange={(e) => {
              ++generation.current;
              setDraft(e.currentTarget.value);
              setError("");
            }}
          />
          <button
            className="rc-link"
            disabled={!draft.trim()}
            onClick={() => {
              ++generation.current;
              inspect(draft);
            }}
          >
            Inspect pasted receipt
          </button>
        </div>
        <button className="rc-link" onClick={reset}>
          Clear this desk
        </button>
        {error && <p role="alert">{error}</p>}
      </div>
      <aside>
        {receipt ? (
          <div aria-live="polite">
            <h4>
              {selection?.synthetic
                ? "Synthetic fixture · not a run"
                : "External receipt · unverified"}
            </h4>
            <p>
              The supplied digest matches the receipt. That does not authenticate the
              producer, establish page completeness or prove any task succeeded.
            </p>
            <dl>
              <dt>Events in this page</dt>
              <dd>{receipt.event_count}</dd>
              <dt>Reported sequence range</dt>
              <dd>
                {receipt.first_seq === null
                  ? "Empty page"
                  : `${receipt.first_seq}–${receipt.last_seq}`}
              </dd>
              {CATEGORY_KEYS.map((key) => (
                <div key={key}>
                  <dt>{labels[key]}</dt>
                  <dd>{receipt.counts[key]}</dd>
                </div>
              ))}
            </dl>
            <p>
              Request counts are events, not a bill or a quality score. A sequence gap may
              be a different task, not missing data. Tool-finish events do not imply
              successful execution.
            </p>
            <details>
              <summary>Receipt provenance</summary>
              <p>Source bytes: {receipt.source_bytes}</p>
              <p>
                Reported source SHA-256:{" "}
                <code style={{ overflowWrap: "anywhere" }}>{receipt.source_sha256}</code>
              </p>
              <p>
                Receipt SHA-256:{" "}
                <code style={{ overflowWrap: "anywhere" }}>{receipt.sha256}</code>
              </p>
              <p>
                Parser reference (not runtime identity):{" "}
                <code style={{ overflowWrap: "anywhere" }}>
                  {receipt.parser_reference}
                </code>
              </p>
              <textarea
                aria-label="Validated count-only receipt"
                readOnly
                onFocus={(e) => e.currentTarget.select()}
                value={JSON.stringify(receipt, null, 2)}
              />
            </details>
            <p>
              No execution authorized. Not admitted to the research ledger. This receipt
              remains in memory until you clear or leave the desk.
            </p>
          </div>
        ) : (
          <p>
            No receipt open. Try the synthetic example or import a count-only receipt.
          </p>
        )}
      </aside>
    </section>
  );
}
