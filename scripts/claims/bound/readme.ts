/**
 * The README's facts about the repository itself: the size of the modelled
 * frame, the length of a published video, the Node it needs and its licence.
 *
 * Each is read from the file that decides it, so editing that file without
 * the README (or the README without it) fails the check.
 */
import { SITE_PROFILE } from "../../../src/lib/siteData.js";
import type { Binding } from "../check.js";
import { README } from "../documents.js";
import { readBytes, readJsonField, readText } from "../records.js";
import { fixed, says } from "../statement.js";

const VIDEO = "public/film/RAIN-Lab-Short.mp4";

/**
 * A video's length in seconds, from its ISO base media header: the `mvhd`
 * box inside the top-level `moov` box holds a timescale and a duration.
 */
export function mp4Seconds(path: string): number {
  const b = readBytes(path);
  const boxes = (from: number, to: number) => {
    const out: { type: string; body: number; end: number }[] = [];
    for (let at = from; at + 8 <= to;) {
      let size = b.readUInt32BE(at);
      const type = b.toString("latin1", at + 4, at + 8);
      let body = at + 8;
      if (size === 1) {
        size = Number(b.readBigUInt64BE(at + 8));
        body += 8;
      } else if (size === 0) size = to - at;
      if (size < 8 || at + size > to) throw new Error(`${path}: malformed box ${type}`);
      out.push({ type, body, end: at + size });
      at += size;
    }
    return out;
  };
  const one = (list: ReturnType<typeof boxes>, type: string) => {
    const found = list.filter((x) => x.type === type);
    if (found.length !== 1) throw new Error(`${path}: ${found.length} ${type} boxes`);
    return found[0]!;
  };
  const moov = one(boxes(0, b.length), "moov");
  const mvhd = one(boxes(moov.body, moov.end), "mvhd");
  const version = b[mvhd.body];
  const [timescale, duration] =
    version === 1
      ? [b.readUInt32BE(mvhd.body + 20), Number(b.readBigUInt64BE(mvhd.body + 24))]
      : [b.readUInt32BE(mvhd.body + 12), b.readUInt32BE(mvhd.body + 16)];
  if (!timescale) throw new Error(`${path}: no timescale`);
  return duration / timescale;
}

export const readme: readonly Binding[] = [
  {
    id: "readme.01.extent",
    doc: README,
    section: "01",
    model: "src/lib/siteData.ts",
    statement: () => {
      const km = fixed(SITE_PROFILE.worldExtentM / 1000, 1);
      return says`The reconstruction covers ${km} km × ${km} km of procedural terrain`;
    },
  },
  {
    id: "readme.02.short",
    doc: README,
    section: "02",
    statement: () => says`· ${Math.round(mp4Seconds(VIDEO))}-second short`,
  },
  {
    id: "readme.07.node",
    doc: README,
    section: "07",
    statement: () => {
      // Only engines.node is evidence; dependency updates rewrite the rest of the file.
      const node = readJsonField("package.json", "engines.node");
      const engine =
        typeof node === "string" ? /^>=(\d+\.\d+)(?:\.0)?$/.exec(node) : null;
      if (!engine) throw new Error("package.json: engines.node is not >=x.y");
      return says`Use **Node.js ${engine[1]!}+**`;
    },
  },
  {
    id: "readme.10.license",
    doc: README,
    section: "10",
    statement: () => {
      const version = /^\s*Version (\d+\.\d+),/m.exec(readText("LICENSE"));
      if (!version) throw new Error("LICENSE: no licence version");
      return says`use the [Apache License ${version[1]!}`;
    },
  },
];
