/** Project only the paired research flies and the footprints their entries name.
 * Reuse the exact reader behind the claims register. No live state or city bundle. */
import { buildings, SOURCE } from "../src/bethesda/model.js";
import { collisionPairs } from "./claims/bound/collision.js";
import { evidenceDigest, fileSha256, traced } from "./claims/records.js";
import { BUILDING_ID, EXIT } from "./echo-exit-figure.js";

export function collisionArchive() {
  const {
    value: { pairs },
    files,
  } = traced(collisionPairs);
  const ids = new Set(
    pairs.flatMap(({ old, repaired }) =>
      [old, repaired].flatMap(({ entry }) => (entry ? [entry.building] : [])),
    ),
  );
  if (!ids.has("building " + BUILDING_ID))
    throw new Error("The ECHO footprint is absent from the paired trials");
  const sites = [...ids].map((name) => {
    const building = buildings.find((b) => "building " + b.id === name);
    if (!building) throw new Error(`Unknown collision site: ${name}`);
    const { id, ring, holes } = building;
    const first = ring[0]!,
      last = ring.at(-1)!;
    if (holes.length || ring.length < 4 || first.x !== last.x || first.z !== last.z)
      throw new Error(`Expected one closed exterior ring: ${name}`);
    return { id, ring };
  });
  return {
    echo: BUILDING_ID,
    exitTick: EXIT.tick,
    sites,
    pairs,
    sources: {
      attribution: SOURCE.attribution,
      snapshot: SOURCE.snapshotSha256,
      trials: evidenceDigest(files),
      engine: fileSha256("src/bethesda/fly/world.ts"),
    },
  };
}
