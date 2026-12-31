# Research programs and residencies

A researcher can return to an open question across visits, account for time spent on each round, and retain a guest's contribution and credit. The host operator uses the existing private [institutional journal](RAIN_INSTITUTIONAL_MEMORY.md#operate-locally). No command schedules work, contacts a guest, shares a file or starts an experiment. **Obtain separate human approval before each experiment.**

## Propose a program

Write a plan in a private directory outside the checkout. Choose a `focused` or `exploratory` track. Give an exploratory question its own finite allowance so a blocked result can be recorded without using time from a focused plan.

```json
{
  "schema": "rain-program/v1",
  "track": "exploratory",
  "question": "Does an ending reveal its preparation?",
  "milestones": ["Document a control", "Find a counterexample"],
  "hours": 6,
  "memory": null
}
```

Use one to eight distinct milestones of up to 180 characters each, a question of up to 500 characters and a positive whole number of hours up to 1,000,000. To build on reviewed work, replace `null` with an object containing only `proposal` and `decision` from a fresh [Studio context export](RAIN_STUDIO_MEMORY.md) in the same journal. The tool rechecks the linked decision and its ancestry on each use. A withdrawn context blocks new entries and disappears from inspection. A new decision on that proposal requires a new plan with its new reference.

Supply the acting principal's credential through `RAIN_MEMORY_TOKEN` for each command. Use the owner's researcher credential to submit the plan. Keep the printed `program` digest as `$program`. Retrying the same plan under the same identity returns the original program.

```sh
planner=experiments/crosslab/programs/program.py
journal=/private/lab/journal.sqlite
policy=/private/lab/credentials.json
python "$planner" "$journal" "$policy" plan /private/lab/plan.json
```

Use a different human reviewer's credential to inspect the proposal and record the planning decision. Other dispositions are `reject` and `revoke`. Use a fresh request ID for every new decision and reuse it only on an identical retry.

```sh
python "$planner" "$journal" "$policy" inspect "$program"
request=$(python -c 'import secrets; print(secrets.token_hex(16))')
python "$planner" "$journal" "$policy" review "$program" approve --request-id "$request"
```

## Resume a visit

The owner and reviewer can inspect the current status, next milestone, remaining hours, earlier notes and residency contributions. With a separately retained trusted journal head, add `--checkpoint "$head"` after the policy path and before the command to check continuity.

```sh
python "$planner" "$journal" "$policy" inspect "$program"
```

For an active program, the owner can record a completed independent round. Copy `previous` and `decision` from the latest inspection. Use the digest of the completed four-seat reveal for `round`. Keep the underlying record for manual verification. Replace the placeholders before submitting.

```json
{
  "schema": "rain-program-checkpoint/v1",
  "previous": "<previous>",
  "decision": "<decision>",
  "round": "<reveal digest>",
  "hours": 2,
  "result": "met",
  "note": "A reset erased the effect."
}
```

```sh
python "$planner" "$journal" "$policy" checkpoint "$program" /private/lab/checkpoint.json
```

Each round can be entered once per program. Hours are self-reported positive whole numbers within the remaining allowance. Use up to 600 characters for the note. A `met` result advances one milestone. Use `continue` or `blocked` to retain the current milestone, or `stop` to close the program. Completion, exhaustion and stopping close the program to new entries. To revise the scope or allowance, submit a new plan for review.

## Bring in another discipline

The owner can prepare a narrow question for another researcher on an active program. Use an existing pseudonymous researcher ID as `assignee`, a discipline of up to 80 characters and a question of up to 400 characters.

```json
{
  "schema": "rain-residency/v1",
  "assignee": "composer",
  "discipline": "Composition",
  "question": "Which tone would you vary?"
}
```

```sh
python "$planner" "$journal" "$policy" invite "$program" /private/lab/invite.json
```

The local `rain-resident-brief/v1` packet contains only the program and invitation digests, discipline, question, schema and `authorizes_execution: false`. Obtain permission before passing it to the guest. Keep the journal, credentials, earlier findings and memory outside the guest's workspace. Keep this brief separate from any blinded replication task.

Use the assigned researcher's credential for a single reply, with the invitation digest from the brief. The guest can supply up to 600 characters of feedback, an optional credit alias of up to 60 characters and an optional artifact digest. Use `null` for omitted credit and artifact, or set all three fields to `null` to decline. A new program review closes earlier invitations. Inspect the program again to see the contribution across visits.

```json
{
  "schema": "rain-resident-return/v1",
  "invitation": "<invitation digest>",
  "response": "Vary the probe and compare displacements.",
  "credit": "Guest composer",
  "artifact": null
}
```

```sh
python "$planner" "$journal" "$policy" contribute "$program" /private/lab/return.json
```

## Operator boundaries

- Use one trusted operator and serialize writes. A conflicting checkpoint history fails validation on replay. The host journal has one reading scope. Keep filesystem and general journal service access private.
- Each UTF-8 JSON input is limited to 12,000 bytes. Use exactly the indicated keys, printable single lines without surrounding whitespace, and lowercase 64-character SHA-256 digests. Text lengths count UTF-16 code units.
- Redact private details and secrets before entry. The append-only journal retains each credential's pseudonym even if credit is omitted. A credit preference grants no permission to publish. Digests identify records but cannot establish authorship or verify reported findings.
- Run the synthetic tests with `python -B -m unittest discover -s experiments/crosslab/institution -p 'test_*.py'`.
