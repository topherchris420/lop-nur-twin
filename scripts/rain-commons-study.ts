/** No live mode. No provider settings. Scripted results go to private stdout. */
import { calibrate, calibrationScope } from "../server/rain/studio/commonsStudy.js";
import { sha256Json } from "../src/rain/sha256.js";

const args = process.argv.slice(3);
const write = (row: unknown) => console.log(JSON.stringify(row));
if (args.length === 1 && args[0] === "--scripted") {
  const review = calibrationScope();
  write({ review, approval: sha256Json(review) });
} else if (args.length === 3 && args[0] === "--scripted" && args[1] === "--approve") {
  const result = await calibrate(args[2]!, write);
  if (result.matched !== result.conventional.assigned) process.exitCode = 1;
} else throw new Error("Review --scripted first, then supply --approve and its digest");
