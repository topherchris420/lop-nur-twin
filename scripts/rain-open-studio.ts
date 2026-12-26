/** Explicit, bounded study only. Print JSON Lines to the operator's private stdout. */
import { configured, localChat } from "../server/rain/studio/provider.js";
import { control, scope, study } from "../server/rain/studio/study.js";
import { sha256Json } from "../src/rain/sha256.js";

const args = process.argv.slice(3);
const dry = args[0] === "--scripted";
if (!dry && args[0] !== "--local") throw new Error("Choose --scripted or --local");
const local = dry ? null : await configured(process.env);
if (!dry && !local) throw new Error("No authorized loopback studio model configured");
const driver = local
  ? { generation: "model" as const, model: local.model, ask: localChat(local) }
  : control;
const review = scope(driver);
const write = (row: unknown) => console.log(JSON.stringify(row));
if (args.length === 1) write({ review, approval: sha256Json(review) });
else if (args.length === 3 && args[1] === "--approve") {
  const report = await study(driver, args[2]!, write);
  if (report.paired !== review.pairs) process.exitCode = 1;
} else throw new Error("Review first, then pass --approve followed by the exact digest");
