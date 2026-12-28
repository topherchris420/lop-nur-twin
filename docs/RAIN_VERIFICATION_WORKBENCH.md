# R.A.I.N. Verification Workbench

An offline engineering review desk in **Research Commons → Workbench →
Verification workbench**, outside a live meeting. It adapts the general
outcome → measured baseline → verification → review workflow described by
[liviaellen/super-claude-skill](https://github.com/liviaellen/super-claude-skill).
The community kit is not installed, executed, or copied into the repository.
All implementation and example data here are original.

- **James:** define an outcome, distinct baseline and candidate revisions,
  metric, units and target.
- **Jasmine:** state the falsifier, constraints and regression requirements.
- **Luca:** enter three paired observations using the same documented
  workload, environment and measurement method.
- **Elena:** inspect the reported outcomes and record what remains unverified.

Names are organizational role prompts, not model outputs. The plan freezes
in this open desk before observations can be entered. A new plan discards the
previous desk; copy the JSON first. The observations remain editable as
human-entered working notes. Record a snapshot before revising a failed outcome (required by the desk); up
to eight earlier snapshots remain unchanged in the current desk and are included
in the copied JSON. Changing an outcome clears its old evidence so a pass cannot inherit a failure note. This is not a durable or independently verified audit trail. The desk does not run tests, connect to models, operate CI, read another
repository, or change the scientific journal. No new permissions are granted.

Three pairs must be complete with comparable conditions reported. The
candidate median must meet the absolute target, and every pair must improve
strictly in the stated direction. A failure blocks review even when the
median improves. All four regression checks need reported passes with a
method/evidence note; missing evidence is not run. Human-written limitations
are required. These rules are a conservative review checklist, not statistical
inference, a CI substitute, an authenticity check or a release approval.

## Synthetic walkthrough

Choose **Open synthetic example**. Three invented baseline times (105, 103,
108 ms) and candidate times (84, 86, 87 ms) give medians 105 and 86 ms against
an invented 90 ms target. The boundary check is deliberately marked failed;
security and end-to-end checks remain unrun. The desk returns blocked rather
than treating the faster synthetic candidate as ready.

Any real use needs actual matched measurements and independent review of
test evidence. The JSON is not a verified scientific record or permission to
execute, merge or publish. It is held in transient browser memory; do not
enter secrets or sensitive records, and copy only after reviewing content.
