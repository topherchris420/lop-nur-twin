/** Dedicated terminal only. No connection, draws or writes during review. */
import { execFileSync } from "node:child_process";
import {
  closeSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin, stderr } from "node:process";
import { fileURLToPath } from "node:url";
import { supervise } from "../server/rain/studio/commonsLive.js";
import { liveReview } from "../server/rain/studio/commonsScope.js";
import { readerPacket, type Work } from "../server/rain/studio/commonsReview.js";
import { sha256Json } from "../src/rain/sha256.js";

const args = process.argv.slice(3);
const [action, file] = args;
if (args.length !== 2 || !file || (action !== "--review" && action !== "--local"))
  throw new Error("Use --review MANIFEST or --local MANIFEST");
const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
const manifest = realpathSync(file);
const directory = dirname(manifest);
if (
  !relative(root, directory).startsWith(".." + sep) &&
  relative(root, directory) !== ".."
)
  throw new Error("Keep the study directory outside the repository");
const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const review = async () => {
  if (
    process.env.NODE_USE_ENV_PROXY === "1" ||
    process.execArgv.includes("--use-env-proxy") ||
    process.env.NODE_OPTIONS?.includes("--use-env-proxy")
  )
    throw new Error("Disable proxy routing");
  if (
    realpathSync(git("rev-parse", "--show-toplevel")) !== root ||
    git(
      "status",
      "--porcelain",
      "--untracked-files=all",
      "--",
      "src",
      "scripts",
      "server",
      "package.json",
      "bun.lock",
    )
  )
    throw new Error("Seal a clean implementation and prompts first");
  return liveReview(
    process.env,
    git("rev-parse", "HEAD"),
    JSON.parse(readFileSync(manifest, "utf8")),
  );
};
const scope = await review(),
  approval = sha256Json(scope);
if (action === "--review") console.log(JSON.stringify({ scope, approval }, null, 2));
else {
  if (!stdin.isTTY || !stderr.isTTY)
    throw new Error("A supervising terminal is required");
  const abort = new AbortController();
  const interrupt = () => abort.abort();
  process.on("SIGINT", interrupt);
  process.on("SIGTERM", interrupt);
  process.on("SIGHUP", interrupt);
  stdin.on("end", interrupt);
  const question = async (text: string, signal: AbortSignal) => {
    const rl = createInterface({
      input: stdin,
      output: stderr,
      terminal: true,
      historySize: 0,
    });
    rl.on("SIGINT", interrupt);
    const close = () => interrupt();
    rl.once("close", close);
    try {
      return await rl.question(text, { signal });
    } catch {
      return "";
    } finally {
      rl.off("close", close);
      rl.close();
    }
  };
  console.error(JSON.stringify(scope, null, 2));
  const entered = await question(
    "Authorize this single reserved study with the full reviewed digest, or stop: ",
    abort.signal,
  );
  if (entered !== approval || abort.signal.aborted) throw new Error("No authorization");
  const output = join(directory, "commons-v2-live");
  mkdirSync(output, { mode: 0o700 }); // exclusive, never resume or truncate
  const fd = openSync(join(output, "private.jsonl"), "wx", 0o600);
  const work: Work[] = [];
  try {
    const report = await supervise(entered, {
      review,
      signal: abort.signal,
      send: fetch,
      step: async (view, signal) => {
        console.error(JSON.stringify(view, null, 2));
        const token = sha256Json({ approval, view }).slice(0, 8);
        const answer = await question(
          "Advance just this turn with " + token + ", or stop: ",
          signal,
        );
        if (answer === token) return "advance";
        return /^redirect/i.test(answer) ? "redirect" : "stop";
      },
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
