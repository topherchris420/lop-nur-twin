import type { ScientificNodeKind } from "./scientificKnowledgeProtocol";
import type { ResearchLink } from "./researchTraversal";

// A fictional reading room. Locators refer only to the passages below.
type Entry = {
  id: string;
  label: string;
  kind: ScientificNodeKind;
  x: number;
  y: number;
  note: string;
  source: string;
};
export const records: Entry[] = [
  {
    id: "clock",
    label: "Clock sync",
    kind: "assumption",
    x: 13,
    y: 49,
    source: "Timing notes · §1",
    note: "Both sensors share one clock. The analysis assumes their timestamps stay aligned throughout the recording.",
  },
  {
    id: "echo",
    label: "Echo delay",
    kind: "hypothesis",
    x: 36,
    y: 28,
    source: "Echo notes · §2",
    note: "An echo should arrive later at the farther sensor. The proposed delay estimate subtracts two timestamps.",
  },
  {
    id: "phase",
    label: "Tone phase",
    kind: "hypothesis",
    x: 36,
    y: 70,
    source: "Phase notes · §2",
    note: "The two microphones may record the same phase. Compare their signals at matched timestamps.",
  },
  {
    id: "pulse",
    label: "Pulse trial",
    kind: "protocol",
    x: 60,
    y: 14,
    source: "Pulse plan · §3",
    note: "Send one pulse and compare arrival times. A timing error could masquerade as a difference in travel time.",
  },
  {
    id: "joint",
    label: "Joint trial",
    kind: "protocol",
    x: 60,
    y: 49,
    source: "Joint plan · §3",
    note: "Record a pulse followed by a steady tone. The same run would test both delay and phase.",
  },
  {
    id: "tone",
    label: "Phase trial",
    kind: "protocol",
    x: 60,
    y: 84,
    source: "Tone plan · §3",
    note: "Compare the two tone recordings at aligned sample times. Repeat at several distances.",
  },
  {
    id: "paperA",
    label: "Echo paper",
    kind: "paper",
    x: 86,
    y: 28,
    source: "Echo draft · §4",
    note: "The draft calls for both the pulse and joint trials. Check the clock assumption before interpreting either one.",
  },
  {
    id: "paperB",
    label: "Phase paper",
    kind: "paper",
    x: 86,
    y: 70,
    source: "Phase draft · §4",
    note: "This draft requires the joint trial and the separate phase trial. Neither has been run.",
  },
  {
    id: "light",
    label: "Light study",
    kind: "paper",
    x: 13,
    y: 14,
    source: "Light draft · §1",
    note: "A separate observer counts lit windows by hand. No link to the sensor clock is recorded.",
  },
  {
    id: "warning",
    label: "Drift warning",
    kind: "contradiction",
    x: 13,
    y: 84,
    source: "Review note · §5",
    note: "The sensors may drift apart. Check synchronization after each recording. This objection remains unresolved.",
  },
];
const link = (
  id: string,
  from: string,
  to: string,
  relation: ResearchLink["relation"],
) => ({ id, from, to, relation });
export const links = [
  link("L01", "echo", "clock", "assumes"),
  link("L02", "phase", "clock", "assumes"),
  link("L03", "pulse", "echo", "tests"),
  link("L04", "tone", "phase", "tests"),
  link("L05", "joint", "echo", "tests"),
  link("L06", "joint", "phase", "tests"),
  link("L07", "paperA", "pulse", "requires"),
  link("L08", "paperA", "joint", "requires"),
  link("L09", "paperB", "tone", "requires"),
  link("L10", "paperB", "joint", "requires"),
  link("L11", "warning", "clock", "challenges"),
];
export const sample = { nodes: records, edges: links };
export const entry = (id: string) => records.find((n) => n.id === id)!;
