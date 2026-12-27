/** The pure agent-event/v1 envelope used by both the browser and the host.
 * Nothing here interprets an event, admits evidence or grants authority. */
import { sha256Json } from "../rain/sha256.js";

export type Generation = "model" | "scripted" | "person" | "host";

export function journalEntry<K extends string, D extends Record<string, unknown>>(
  previous: { seq: number; sha256: string } | undefined,
  at: string,
  task_id: string | null,
  actor: string,
  kind: K,
  generation: Generation,
  data: D,
) {
  const body = {
    schema: "agent-event/v1" as const,
    system: "rain-lab" as const,
    seq: (previous?.seq ?? 0) + 1,
    at,
    actor,
    kind,
    task_id,
    generation,
    data,
    prev: previous?.sha256 ?? null,
  };
  return { ...body, sha256: sha256Json(body) };
}
