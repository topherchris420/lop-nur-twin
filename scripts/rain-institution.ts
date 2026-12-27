/** Separate v3 entry point. No study writes to a checkout, registry or service. */
import {
  closeSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import {
  comparisonSlip,
  runTeams,
  type TeamRow,
} from "../server/rain/studio/institutionStudy.js";
import {
  readingCopy,
  reconcile,
  type Copy,
} from "../server/rain/studio/institutionReview.js";
import { scriptedScope, teamLiveReview } from "../server/rain/studio/institutionScope.js";
import { sha256Json } from "../src/rain/sha256.js";
import { authorizeTerminal, cleanCommit, privateDirectory } from "./commons-terminal.js";

const [action, file, extra, last, ...rest] = process.argv.slice(3);
const read = (path: string): unknown => {
  const real = realpathSync(path);
  privateDirectory(dirname(real));
  const stat = statSync(real);
  if (!stat.isFile() || stat.size > 8 * 1024 * 1024)
    throw new Error("Invalid study file");
  return JSON.parse(readFileSync(real, "utf8"));
};
const save = (dir: string, name: string, data: unknown) =>
  writeFileSync(join(dir, name + ".json"), JSON.stringify(data, null, 2) + "\n", {
    flag: "wx",
    mode: 0o600,
  });
if (
  !file ||
  rest.length ||
  !["--scripted", "--review", "--local", "--reconcile"].includes(action ?? "")
)
  throw new Error(
    "Use --scripted DIRECTORY [--approve DIGEST], --review or --local MANIFEST, or --reconcile DIRECTORY FIRST SECOND",
  );

if (action === "--reconcile") {
  const dir = privateDirectory(file);
  if (!extra || !last) throw new Error("Provide two independent responses");
  const copy = (n: number) =>
    ({
      packet: read(join(dir, "reader-" + n + ".json")),
      privateKey: read(join(dir, "private-key-" + n + ".json")),
    }) as Copy;
  save(dir, "reviews", reconcile(copy(1), read(extra), copy(2), read(last)));
} else {
  const dry = action === "--scripted";
  const path = realpathSync(file);
  const dir = privateDirectory(dry ? path : dirname(path));
  const review = () => teamLiveReview(process.env, cleanCommit(), read(path));
  const scope = dry ? scriptedScope(cleanCommit()) : await review();
  const approval = sha256Json(scope);
  if (extra !== undefined && (!dry || extra !== "--approve" || last !== approval))
    throw new Error(
      "Only the scripted study accepts the exact approval digest by argument",
    );
  if (action === "--review" || (dry && !extra))
    console.log(JSON.stringify({ scope, approval }, null, 2));
  else {
    const execution =
      scope.split === "live"
        ? { kind: "model" as const, op: { ...(await authorizeTerminal(scope)), review } }
        : { kind: "scripted" as const, scope, signal: new AbortController().signal };
    const output = join(dir, "institution-v3-" + scope.split);
    mkdirSync(output, { mode: 0o700 });
    const fd = openSync(join(output, "private.jsonl"), "wx", 0o600);
    const rows: TeamRow[] = [];
    try {
      const report = await runTeams(
        approval,
        (entry) => {
          writeFileSync(fd, JSON.stringify(entry) + "\n");
          fsyncSync(fd);
          if ("result" in entry) {
            rows.push(entry);
            if (!dry)
              console.error(
                JSON.stringify({
                  phase: entry.snapshot?.phase,
                  last: entry.snapshot?.board.at(-1),
                }),
              );
          }
        },
        execution,
      );
      if (report.stopped || report.matched !== scope.plan.pairs) process.exitCode = 1;
      save(output, "summary", comparisonSlip(rows, scope));
      for (const n of [1, 2] as const) {
        const { packet, privateKey } = readingCopy(rows, approval, n);
        save(output, "private-key-" + n, privateKey);
        save(output, "reader-" + n, packet);
      }
      console.log(
        JSON.stringify({
          output,
          matched: report.matched,
          stopped: report.stopped,
          normalized: report.normalized,
        }),
      );
    } finally {
      closeSync(fd);
    }
  }
}
