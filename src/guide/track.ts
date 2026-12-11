import type { guideArchive, RecordPoint } from "../../scripts/guide-archive";

export type Archive = ReturnType<typeof guideArchive>;
type Frame = Archive["detail"];

export function project(frame: Frame, p: RecordPoint) {
  return { x: (p.x - frame.x0) * frame.scale, y: (p.z - frame.z0) * frame.scale };
}

/** Never zoom back into the wall as the fly crosses a corner of the frame. */
export function closeThrough({ samples, detail, exit }: Archive) {
  const outside = samples.findIndex((p, i) => {
    if (i <= exit) return false;
    const { x, y } = project(detail, p);
    return x < 24 || x > 576 || y < 24 || y > 456;
  });
  return outside === -1 ? samples.length - 1 : outside - 1;
}

export function trace({ samples, gap }: Archive, frame: Frame) {
  return samples.map((p, i) => {
    const { x, y } = project(frame, p);
    return (i === 0 || i === gap ? "M" : "L") + x.toFixed(2) + "," + y.toFixed(2);
  });
}

/** A link is to an exact recorded tick, never a neighbouring estimate. */
export function lookup({ samples }: Archive, tick: number | undefined) {
  const index = samples.findIndex((s) => s.tick === tick);
  return index < 0 ? samples.length - 1 : index;
}

export function samplesCsv({ samples, gap }: Archive) {
  return (
    [
      "tick,source,utc,x_m_east,z_m_south,mode,meals,gap_before",
      ...samples.map((s, i) =>
        [s.tick, s.source, s.utc, s.x, s.z, s.mode, s.meals, i === gap].join(","),
      ),
    ].join("\r\n") + "\r\n"
  );
}
