import type { TreeEdgeDef, TreeNodeDef } from "./types";

export type PositionedNode = TreeNodeDef & { x: number; y: number };

const NODE_W = 120;
const H_GAP = 28;
const V_GAP = 90;

/** Simple tidy-tree layout for recursion DAGs/trees. */
export function layoutTree(
  nodes: TreeNodeDef[],
  edges: TreeEdgeDef[],
): PositionedNode[] {
  if (nodes.length === 0) return [];

  const children = new Map<string, string[]>();
  const hasParent = new Set<string>();
  for (const e of edges) {
    const list = children.get(e.source) ?? [];
    list.push(e.target);
    children.set(e.source, list);
    hasParent.add(e.target);
  }

  const roots = nodes.filter((n) => !hasParent.has(n.id));
  const rootId = roots[0]?.id ?? nodes[0].id;

  const leafCount = new Map<string, number>();
  function countLeaves(id: string): number {
    if (leafCount.has(id)) return leafCount.get(id)!;
    const kids = children.get(id) ?? [];
    const c =
      kids.length === 0 ? 1 : kids.reduce((sum, k) => sum + countLeaves(k), 0);
    leafCount.set(id, c);
    return c;
  }
  countLeaves(rootId);

  const positions = new Map<string, { x: number; y: number }>();
  let nextX = 0;

  function place(id: string, depth: number) {
    const kids = children.get(id) ?? [];
    if (kids.length === 0) {
      positions.set(id, { x: nextX, y: depth });
      nextX += 1;
      return;
    }
    for (const k of kids) place(k, depth + 1);
    const xs = kids.map((k) => positions.get(k)!.x);
    const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
    positions.set(id, { x: mid, y: depth });
  }

  place(rootId, 0);

  // Orphans (disconnected) — place to the right
  for (const n of nodes) {
    if (!positions.has(n.id)) {
      positions.set(n.id, { x: nextX, y: 0 });
      nextX += 1;
    }
  }

  const unit = NODE_W + H_GAP;
  return nodes.map((n) => {
    const p = positions.get(n.id)!;
    return {
      ...n,
      x: p.x * unit,
      y: p.y * V_GAP,
    };
  });
}
