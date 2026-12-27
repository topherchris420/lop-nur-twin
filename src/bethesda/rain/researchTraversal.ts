import type { ScientificEdge, ScientificNode } from "./scientificKnowledgeProtocol";

export type Direction = "dependents" | "inputs";
export type ResearchLink = Pick<ScientificEdge, "id" | "from" | "to" | "relation">;
export type Network = {
  nodes: readonly Pick<ScientificNode, "id">[];
  edges: readonly ResearchLink[];
};
export const dependency = (edge: ResearchLink) =>
  edge.relation === "assumes" ||
  edge.relation === "tests" ||
  edge.relation === "requires";

export const bounds = { nodes: 256, edges: 4096 };
const lexical = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Compile once for both engines. The edge order is the tie break for shortest paths. */
export function prepare(
  graph: Network,
  start: string,
  direction: Direction,
  omit?: string,
) {
  if (
    !graph.nodes.length ||
    graph.nodes.length > bounds.nodes ||
    graph.edges.length > bounds.edges ||
    (direction !== "inputs" && direction !== "dependents")
  )
    throw new Error("Invalid graph bounds or direction");
  const ids = graph.nodes.map((n) => n.id).sort(lexical);
  const index = new Map(ids.map((id, i) => [id, i]));
  const valid = (id: string) =>
    typeof id === "string" && id.length > 0 && id.length <= 160;
  if (index.size !== ids.length || !ids.every(valid) || !index.has(start))
    throw new Error("Invalid node or start");
  const seen = new Set<string>();
  const arcs = [];
  for (const edge of graph.edges) {
    const { id, from, to } = edge;
    if (!valid(id) || seen.has(id) || !index.has(from) || !index.has(to))
      throw new Error("Invalid link");
    seen.add(id);
    if (!dependency(edge) || id === omit) continue;
    const a = index.get(from)!,
      b = index.get(to)!;
    arcs.push({
      id,
      src: direction === "inputs" ? a : b,
      dst: direction === "inputs" ? b : a,
    });
  }
  if (omit !== undefined && !graph.edges.some((e) => e.id === omit && dependency(e)))
    throw new Error("Cannot omit that link");
  arcs.sort((a, b) => lexical(a.id, b.id));
  const outgoing = ids.map(() => [] as number[]);
  arcs.forEach(({ src }, i) => outgoing[src]!.push(i));
  return { ids, root: index.get(start)!, arcs, outgoing };
}
export type Prepared = ReturnType<typeof prepare>;
export type Walk = {
  distance: Int32Array;
  via: Int32Array;
  rounds: number;
  inspections: number;
  complete: boolean;
};

function initial(g: Prepared, limit: number) {
  if (!Number.isInteger(limit) || limit < 0 || limit > bounds.nodes)
    throw new Error("Invalid hop budget");
  const distance = new Int32Array(g.ids.length).fill(-1);
  distance[g.root] = 0;
  return { distance, via: new Int32Array(g.ids.length).fill(-1) };
}

/** Queue BFS. Process an entire distance layer before closing its ties. */
export function breadthFirst(g: Prepared, limit: number): Walk {
  const { distance, via } = initial(g, limit);
  const queue = [g.root];
  let head = 0,
    rounds = 0,
    inspections = 0;
  while (head < queue.length && rounds < limit && queue.length < distance.length) {
    const end = queue.length;
    rounds++;
    while (head < end) {
      const u = queue[head++]!;
      for (const k of g.outgoing[u]!) {
        inspections++;
        const v = g.arcs[k]!.dst;
        if (distance[v] === -1) {
          queue.push(v);
          distance[v] = rounds;
          via[v] = k;
        } else if (distance[v] === rounds && k < via[v]!) via[v] = k;
      }
    }
  }
  return {
    distance,
    via,
    rounds,
    inspections,
    complete:
      head === queue.length ||
      queue.length === distance.length ||
      rounds >= distance.length - 1,
  };
}

/**
 * LoopedWSP-inspired fixed update on sparse binary adjacency, with a witness channel.
 * Read only the previous frontier, pool active senders by destination, mask out
 * visited nodes, then latch the next frontier. No learned parameters or inference.
 */
export function propagate(g: Prepared, limit: number): Walk {
  const { distance, via } = initial(g, limit);
  const frontier = new Uint8Array(distance.length);
  const incoming = new Int32Array(distance.length);
  frontier[g.root] = 1;
  let rounds = 0,
    inspections = 0,
    live = 1,
    reached = 1;
  while (rounds < limit && live > 0 && reached < distance.length) {
    incoming.fill(-1);
    for (let k = 0; k < g.arcs.length; k++) {
      const { src, dst } = g.arcs[k]!;
      inspections++;
      if (frontier[src] && incoming[dst] === -1) incoming[dst] = k;
    }
    rounds++;
    live = 0;
    for (let i = 0; i < frontier.length; i++) {
      frontier[i] = 0;
      if (distance[i] === -1 && incoming[i] !== -1) {
        frontier[i] = 1;
        distance[i] = rounds;
        via[i] = incoming[i]!;
        live++;
      }
    }
    reached += live;
  }
  return {
    distance,
    via,
    rounds,
    inspections,
    complete: !live || reached === distance.length || rounds >= distance.length - 1,
  };
}

export function sameAnswer(a: Walk, b: Walk) {
  return (
    a.complete === b.complete &&
    a.distance.length === b.distance.length &&
    a.distance.every((d, i) => d === b.distance[i] && a.via[i] === b.via[i])
  );
}

/** Check shortest paths without using either frontier. A descending witness
 * proves attainability. Every eligible edge must satisfy the distance bound. */
export function certified(g: Prepared, w: Walk, limit: number) {
  const { distance: d, via } = w;
  if (
    d.length !== g.ids.length ||
    via.length !== d.length ||
    d[g.root] !== 0 ||
    via[g.root] !== -1
  )
    return false;
  for (let i = 0; i < d.length; i++) {
    if (i === g.root) continue;
    const depth = d[i]!,
      edge = g.arcs[via[i]!];
    if (depth === -1) {
      if (via[i] !== -1) return false;
      continue;
    }
    if (depth < 1 || depth > limit || edge?.dst !== i || d[edge.src] !== depth - 1)
      return false;
  }
  return g.arcs.every(({ src, dst }, k) => {
    const from = d[src]!,
      to = d[dst]!;
    if (from < 0 || (!w.complete && from >= limit)) return true;
    return to >= 0 && (to <= from || (to === from + 1 && via[dst]! <= k));
  });
}

export function route(g: Prepared, w: Walk, id: string) {
  const target = g.ids.indexOf(id);
  if (target < 0) throw new Error("Unknown target");
  if (w.distance[target] === -1) return null;
  const route = [];
  let v = target;
  for (let steps = 0; v !== g.root; steps++) {
    const edge = g.arcs[w.via[v]!];
    if (
      steps >= g.ids.length ||
      edge?.dst !== v ||
      w.distance[edge.src] !== w.distance[v]! - 1
    )
      throw new Error("Broken path");
    route.push(edge.id);
    v = edge.src;
  }
  return route.reverse();
}
