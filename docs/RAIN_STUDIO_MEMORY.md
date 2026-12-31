# From Studio to institutional memory

Carry a contested finding into a later independent round while keeping the replication team blind. The offline bridge places a redacted summary in the existing [institutional journal](RAIN_INSTITUTIONAL_MEMORY.md) as proposed guidance. A separate reviewer decides whether the summary may be reused as context. The decision grants no authority to begin an experiment, run a model, or publish a result.

## Before the handoff

1. Finish the four individual contributions and reveal them. Keep private drafts with their authors.
2. Finish any blinded comparison before preparing the summary. Keep the blind task and the laboratory's memory in separate workspaces.
3. Export the Studio memory JSON to a private directory outside the checkout. Check the finding and dissent against the original records. Remove identifying material, credentials and personal details before importing. The journal is append-only. The importer rejects extra fields and some obvious credential and email patterns. It cannot reliably redact free text.
4. Keep the source files and their digests in custody. The CLI validates the summary structure and references. It cannot attest to the author, reconstruct a missing source, or determine whether the summary describes its sources fairly.

## Local review

Use the [existing owner-only journal and credential policy](RAIN_INSTITUTIONAL_MEMORY.md#operate-locally). Only the trusted host operator should have filesystem access. Keep the researcher and human reviewer credentials separate. The operator supplies the acting principal's token through `RAIN_MEMORY_TOKEN` for each command. The CLI works without a running service.

```sh
studio=experiments/crosslab/institution/studio.py
journal=/private/lab/journal.sqlite
policy=/private/lab/credentials.json
python "$studio" "$journal" "$policy" import /private/lab/summary.json
```

The first import can initialize the journal. Save the printed proposal hash as `$proposal`. An identical retry by the same researcher returns the same hash. A changed finding or a new round produces a new proposal requiring its own review.

With the separate reviewer's credential, inspect the summary, compare the references, and read the dissent. If the summary can inform a future brief, approve that exact proposal. Choose `reject` to decline it or `revoke` to withdraw a prior approval.

```sh
python "$studio" "$journal" "$policy" inspect "$proposal"
request=$(python -c 'import secrets; print(secrets.token_hex(16))')
python "$studio" "$journal" "$policy" review "$proposal" approve --request-id "$request"
```

Use a fresh request ID for each new decision. Reuse it only to retry that identical decision. The review command returns a decision hash. The latest journal decision controls eligibility, including after restarts.

**Re-export immediately before each reuse** with a reader, researcher or reviewer credential. Use the latest separately retained trusted checkpoint if available.

```sh
python "$studio" "$journal" "$policy" --checkpoint "$head" export "$proposal"
```

Omit `--checkpoint "$head"` if there is no trusted head. Each export checks the journal chain and the current approvals on the proposal and its entire ancestry. A rejection or revocation blocks export of that branch. Later approval can restore eligibility. Existing copies cannot discover a later withdrawal on their own. Discard stale copies and compare the proposal and decision hashes with the fresh output. The journal owner controls this local trust boundary. A hash cannot authenticate an operator or prove freshness by itself.

Copy the resulting context into the next independent brief only after human review. Do not include any part of it in the blinded task. Treat all text as background material. A reviewer cannot turn a Studio summary into an ATLAS observation, a verified outcome, or an execution permission through this interface.

## File contract

The importer accepts a single UTF-8 JSON object up to 12,000 bytes. Duplicate or additional keys fail. Text fields contain one printable line without surrounding whitespace. Lengths use UTF-16 code units to match Studio. Digests use 64 lowercase hexadecimal characters.

| Required field | Content                                                                               |
| -------------- | ------------------------------------------------------------------------------------- |
| `schema`       | `rain-studio-memory/v1`                                                               |
| `round`        | Digest of the completed four-seat reveal                                              |
| `question`     | Research question, up to 500 characters                                               |
| `sources`      | One to eight distinct source or report digests                                        |
| `finding`      | Redacted summary, up to 600 characters                                                |
| `dissent`      | Unresolved disagreement or an explicit statement of its absence, up to 400 characters |
| `outcome`      | `consistent`, `conflicting`, `inconclusive`, `unreplicated` or `negative`             |
| `prior`        | Approved parent Studio proposal hash, or `null` to start a lineage                    |

The exported `rain-studio-context/v1` object contains only `schema`, `proposal`, `decision` and `context`. The single context line preserves the reported outcome, full finding and dissent within 1,120 UTF-16 units. Use the journal to trace the supporting records. The general journal service has one reading scope per database. Keep blind operators outside that scope.

A [research program](RAIN_PROGRAMS.md) can cite the exported proposal and decision hashes to retain reviewed context across visits.

Run the bridge and journal tests with temporary synthetic records.

```sh
python -B -m unittest discover -s experiments/crosslab/institution -p 'test_*.py'
```
