/** Dedicated terminal only. No connection, draws or writes during review. */
import { authorizeTerminal, cleanCommit, privateDirectory } from "./commons-terminal.js";
import {
  closeSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { supervise } from "../server/rain/studio/commonsLive.js";
import { liveReview } from "../server/rain/studio/commonsScope.js";
import { readerPacket, type Work } from "../server/rain/studio/commonsReview.js";
import { sha256Json } from "../src/rain/sha256.js";

const args = process.argv.slice(3);
const [action, file] = args;
if (args.length !== 2 || !file || (action !== "--review" && action !== "--local"))
  throw new Error("Use --review MANIFEST or --local MANIFEST");
const manifest = realpathSync(file);
const directory = privateDirectory(dirname(manifest));
const review = async () =>
  liveReview(process.env, cleanCommit(), JSON.parse(readFileSync(manifest, "utf8")));
const scope = await review(),
  approval = sha256Json(scope);
if (action === "--review") console.log(JSON.stringify({ scope, approval }, null, 2));
else {
  const operator = await authorizeTerminal(scope);
  const output = join(directory, "commons-v2-live");
  mkdirSync(output, { mode: 0o700 }); // exclusive, never resume or truncate
  const fd = openSync(join(output, "private.jsonl"), "wx", 0o600);
  const work: Work[] = [];
  try {
    const report = await supervise(approval, {
      review,
      ...operator,
      emit: (entry) => {
        writeFileSync(fd, JSON.stringify(entry) + "\n");
        fsyncSync(fd);
        if ("result" in entry && entry.snapshot) {
          const row = { snapshot: entry.snapshot, subject: entry.subject };
          if (entry.deviation !== "Invalid record") work.push(row);
          console.error(
            JSON.stringify({
              phase: row.snapshot.phase,
              last: row.snapshot.board.at(-1),
            }),
          );
        }
      },
    });
    if (report.stopped || report.matched !== scope.plan.pairs) process.exitCode = 1;
    for (const reader of [1, 2]) {
      const { packet, key, digest } = readerPacket(
        work,
        sha256Json({ reader, approval, journals: work.map((w) => w.snapshot.journal) }),
      );
      const save = (name: string, data: unknown) =>
        writeFileSync(
          join(output, name + "-" + reader + ".json"),
          JSON.stringify(data, null, 2) + "\n",
          { flag: "wx", mode: 0o600 },
        );
      save("private-key", { digest, key });
      save("reader", packet);
    }
  } finally {
    closeSync(fd);
  }
}
