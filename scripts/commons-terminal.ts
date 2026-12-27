/** The two supervised studies share the terminal, never an authorization. */
import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { relative, sep } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin, stderr } from "node:process";
import { fileURLToPath } from "node:url";
import type { Supervision } from "../server/rain/studio/commonsLive.js";
import { sha256Json } from "../src/rain/sha256.js";

const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
export function privateDirectory(path: string) {
  const directory = realpathSync(path);
  if (
    !relative(root, directory).startsWith(".." + sep) &&
    relative(root, directory) !== ".."
  )
    throw new Error("Keep the study directory outside the repository");
  return directory;
}
const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
export function cleanCommit() {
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
  return git("rev-parse", "HEAD");
}

export async function authorizeTerminal(scope: object): Promise<Supervision> {
  const approval = sha256Json(scope);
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
  return {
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
  };
}
