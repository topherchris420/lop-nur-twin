import { UNSAFE_TEXT } from "../protocol.js";

type Stroke = [x: number, y: number][];
export type Artifact =
  | { kind: "text"; title: string; method: string; text: string }
  | { kind: "sketch"; title: string; strokes: Stroke[] }
  | {
      kind: "diagram";
      title: string;
      strokes: Stroke[];
      labels: [number, number, string][];
    }
  | { kind: "sound"; title: string; tones: [hz: number, ms: number][] };

// Disclose representation limits only after a method proposal. Nothing here
// specifies the subject, rewards an artifact or requests one.
export const ARTIFACT_FORMAT =
  "Optional artifact data. Use exactly {kind,title,...} with a nonempty title (max 80). " +
  'For kind "text" add method (max 48) and text (max 1200). ' +
  'For "sketch" add strokes (1–8 lists of 2–24 [x,y] points). ' +
  'For "diagram" add strokes and labels (1–8 [x,y,label], label max 16). ' +
  'Coordinates are integers 0–100, y up. For "sound" add tones (1–12 sequential [Hz,ms] integer pairs, 80–1200 Hz and 50–500 ms each).';

function invalid(): never {
  throw new Error("Invalid or oversized curiosity artifact");
}

function prose(value: unknown, max: number, multiline = false): string {
  if (
    typeof value !== "string" ||
    value.length > max ||
    !value.trim() ||
    UNSAFE_TEXT.test(value) ||
    /[\ud800-\udfff]/u.test(value) ||
    (!multiline && /[\t\r\n\u2028\u2029]/u.test(value))
  )
    invalid();
  return value;
}

function integer(value: unknown, min = 0, max = 100): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max)
    invalid();
  return value;
}

// Check descriptors before reading fields. Object accessors are not data.
function field(value: object, name: string | number) {
  const own = Object.getOwnPropertyDescriptor(value, name);
  return own?.enumerable && Object.hasOwn(own, "value");
}

function list(value: unknown, min: number, max = min): unknown[] {
  if (
    !Array.isArray(value) ||
    value.length < min ||
    value.length > max ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    Reflect.ownKeys(value).length !== value.length + 1
  )
    invalid();
  for (let i = 0; i < value.length; i++) if (!field(value, i)) invalid();
  return value;
}

// Accept only decoded JSON. Rebuild every level to keep later changes to
// borrowed arrays out of the journal. Rendered strings remain inert text.
// The only drawable or audible inputs are bounded numbers.
export function parseArtifact(value: unknown): Artifact {
  if (
    !value ||
    typeof value !== "object" ||
    Object.getPrototypeOf(value) !== Object.prototype
  )
    invalid();
  const data = value as Record<string, unknown>;
  function fields(...extra: string[]) {
    const expected = ["kind", "title", ...extra];
    if (
      Reflect.ownKeys(data).length !== expected.length ||
      !expected.every((key) => field(data, key))
    )
      invalid();
  }
  if (!field(data, "kind") || !field(data, "title")) invalid();
  const title = prose(data.title, 80);
  const kind = data.kind;
  switch (kind) {
    case "text":
      fields("method", "text");
      return {
        kind,
        title,
        method: prose(data.method, 48),
        text: prose(data.text, 1200, true),
      };
    case "sound":
      fields("tones");
      return {
        kind,
        title,
        tones: list(data.tones, 1, 12).map((tone) => {
          const [hz, ms] = list(tone, 2);
          return [integer(hz, 80, 1200), integer(ms, 50, 500)];
        }),
      };
    case "sketch":
    case "diagram": {
      if (kind === "sketch") fields("strokes");
      else fields("strokes", "labels");
      const strokes = list(data.strokes, 1, 8).map((line): Stroke =>
        list(line, 2, 24).map((point) => {
          const [x, y] = list(point, 2);
          return [integer(x), integer(y)];
        }),
      );
      if (kind === "sketch") return { kind, title, strokes };
      return {
        kind,
        title,
        strokes,
        labels: list(data.labels, 1, 8).map((label) => {
          const [x, y, text] = list(label, 3);
          return [integer(x), integer(y), prose(text, 16)];
        }),
      };
    }
    default:
      return invalid();
  }
}
