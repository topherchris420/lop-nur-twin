# Algorithmic Reasoning Workshop

Open **Worlds → R.A.I.N. Lab → Research Panel → R.A.I.N. Open Studio →
Workbench** outside a live session, then open the Algorithmic Reasoning
Workshop in a new tab.

This is a host-written offline teaching instrument inspired by [Looped
Weight-Space Programming](https://github.com/mbzuai-oryx/LoopedWSP) (Elsayed
et al., 2026, [preprint](https://arxiv.org/abs/2612.41432)). No upstream
code or weights are bundled. Unlike the paper's looped neural
transformers, both instruments here are ordinary explicit algorithms.
They do not establish benefits of neural weight-space programming.

- Elena's parity bench advances one binary digit per pass; the running
  XOR is checked by integer population count modulo two. It relates to
  the XOR rule of [The Memory Register](media/rain-lab-creative/README.md),
  but is not the painting's complete two-bit decoder.
- Luca's graph bench propagates integer distance from a goal across a
  bounded rectangular graph. Every pass reads the previous frame. A
  queue-based breadth-first search, starting at the other end, is the
  separate exact comparator. The displayed path follows decreasing
  distances. An exhausted budget abstains rather than declaring no path;
  no-change convergence may establish unreachability. Inspection counts
  are algorithm-specific, not measured timing or FLOPs.

No provider, trained or hand-written neural weights, model calls, network
requests from the computation, persistent storage, writable research
ledger, session prompts, autonomous rules or evaluation-reserve access.
The source link is optional. Inputs stay in the open workshop tab.
The existing live program, frozen study, threshold and evidence are untouched.

## Reproduce the developmental check

From the repository root, using the existing Node runtime:

```sh
node --test scripts/rain-reasoning/engine.test.mjs scripts/rain-reasoning/ui.test.mjs
```

All 2,046 nonempty bit strings of lengths 1–10 and every prefix agreed.
All 128 wall configurations of a 3×3 grid with opposite corners fixed,
512 newly generated rectangular synthetic grids and three displayed examples
agreed with the exact distance or unreachable result. These are deterministic
development/regression cases, not an independently preregistered study.

The displayed examples give these observed edge-inspection counts:

| Example         | Shortest path edges | Wave passes | Wave edge inspections | BFS edge inspections |
| --------------- | ------------------: | ----------: | --------------------: | -------------------: |
| Long way round  |                  16 |          16 |                   480 |                   48 |
| Multiple routes |                  12 |          12 |                   531 |                   88 |
| No connection   |         Unreachable |           9 |                   832 |                   64 |

The wave is inspectable but visits many edges repeatedly. The queue is much
more efficient on these examples. Do not equate correctness with efficiency.
The UI contract test uses a synthetic DOM, not a browser. The hosted route,
real keyboard/touch interaction, screen reader and full build remain CI
and preview verification tasks.

## Next step, only after separate authorization

Review the upstream MIT-licensed parity and graph transformer code and
weights, pin their exact revision and hashes, obtain explicit permission for
any missing weights or tools, and run the specialist in a bounded isolated
environment with no write or model-service capability. Freeze genuinely new
evaluation cases and budgets in advance. Compare against these simple exact
algorithms for correctness, abstention, resource consumption and failure
modes. Preserve negative results. Do not change the reserved Commons study,
automatically adopt a neural instrument, or infer general intelligence.
