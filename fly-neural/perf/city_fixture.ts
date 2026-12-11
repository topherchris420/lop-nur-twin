// Offline fixture and digest checks for the two saved branches of a research life.
import { readFileSync, writeFileSync } from "node:fs";
import {
  birth,
  checkpointLife,
  restoreLife,
} from "../../src/bethesda/life/continuity.js";
import { headlessGenesis } from "../../src/bethesda/life/headless.js";
import { PLASTICITY_LIFE } from "../../src/bethesda/life/plasticOrganism.js";
import { sha256Json } from "../../src/rain/sha256.js";

const [mode, path] = process.argv.slice(-2);
if (mode === "create") {
  const genesis = headlessGenesis({
    seed: 193884,
    pedestrians: 1,
    vehicles: 0,
    buses: 0,
    statisticalPopulation: 4,
  });
  const life = PLASTICITY_LIFE.build(structuredClone(genesis));
  const checkpoint = checkpointLife(PLASTICITY_LIFE, life, {
    genesis,
    birth: birth(PLASTICITY_LIFE.id, genesis, "dec11000000000000000000000000226"),
    previous: null,
  });
  writeFileSync(path!, JSON.stringify(checkpoint), { flag: "wx", mode: 0o600 });
  console.log(checkpoint.birth.individual);
} else if (mode === "verify") {
  const pair = JSON.parse(readFileSync(path!, "utf8"));
  restoreLife(PLASTICITY_LIFE, pair.checkpoint);
  console.log(sha256Json({ checkpoint: pair.checkpoint.digest, clock: pair.clock }));
} else {
  throw new Error("expected create or verify");
}
