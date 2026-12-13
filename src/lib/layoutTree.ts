import type { TreeEdgeDef, TreeNodeDef } from "./types";

export type PositionedNode = TreeNodeDef & { x: number; y: number; width: number };

const CHAR_W = 7.4;
const PAD_X = 36;
const MIN_W = 110;
const MAX_W = 380;
const H_GAP = 40;
const V_GAP = 120;

export function estimateNodeWidth(label: string): number {
  return Math.min(MAX_W, Math.max(MIN_W, Math.ceil(label.length * CHAR_W + PAD_X)));
}

/**
 * Width-aware tidy tree layout so long call labels (e.g. solve("mississippi", …))
 * do not overlap horizontally.
 */
export function layoutTree(
  nodes: TreeNodeDef[],
  edges: TreeEdgeDef[],
): PositionedNode[] {
  if (nodes.length === 0) return [];

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const children = new Map<string, string[]>();
  const hasParent = new Set<string>();
  for (const e of edges) {
    const list = children.get(e.source) ?? [];
    if (!list.includes(e.target)) list.push(e.target);
    children.set(e.source, list);
    hasParent.add(e.target);
  }

  const roots = nodes.filter((n) => !hasParent.has(n.id)).map((n) => n.id);
  if (roots.length === 0) roots.push(nodes[0].id);

  type Pos = { cx: number; y: number; w: number };
  const positions = new Map<string, Pos>();
  let nextX = 0;

  function widthOf(id: string): number {
    return estimateNodeWidth(byId.get(id)?.label ?? id);
  }

  function place(id: string, depth: number) {
    if (positions.has(id)) return;
    const kids = (children.get(id) ?? []).filter((k) => byId.has(k));
    const w = widthOf(id);

    if (kids.length === 0) {
      const cx = nextX + w / 2;
      positions.set(id, { cx, y: depth, w });
      nextX += w + H_GAP;
      return;
    }

    for (const k of kids) place(k, depth + 1);

    const childPos = kids.map((k) => positions.get(k)!);
    let mid = (childPos[0].cx + childPos[childPos.length - 1].cx) / 2;

    // If parent is wider than the span of children, push subsequent siblings apart
    const childSpanLeft = childPos[0].cx - childPos[0].w / 2;
    const childSpanRight = childPos[childPos.length - 1].cx + childPos[childPos.length - 1].w / 2;
    const childSpan = childSpanRight - childSpanLeft;
    if (w > childSpan) {
      const shift = (w - childSpan) / 2;
      mid = childSpanLeft + w / 2;
      // expand nextX at least past parent
      nextX = Math.max(nextX, childSpanLeft + w + H_GAP);
      void shift;
    }

    positions.set(id, { cx: mid, y: depth, w });
  }

  for (const r of roots) {
    place(r, 0);
    nextX += H_GAP; // gap between forest roots
  }

  // Orphans
  for (const n of nodes) {
    if (!positions.has(n.id)) {
      const w = widthOf(n.id);
      positions.set(n.id, { cx: nextX + w / 2, y: 0, w });
      nextX += w + H_GAP;
    }
  }

  // Resolve collisions on the same depth (sweep left→right)
  const byDepth = new Map<number, string[]>();
  for (const [id, p] of positions) {
    const list = byDepth.get(p.y) ?? [];
    list.push(id);
    byDepth.set(p.y, list);
  }
  for (const ids of byDepth.values()) {
    ids.sort((a, b) => positions.get(a)!.cx - positions.get(b)!.cx);
    for (let i = 1; i < ids.length; i++) {
      const prev = positions.get(ids[i - 1])!;
      const cur = positions.get(ids[i])!;
      const minCx = prev.cx + prev.w / 2 + H_GAP + cur.w / 2;
      if (cur.cx < minCx) {
        const delta = minCx - cur.cx;
        // shift this node and all to the right on this depth (and their subtrees lightly via cx only)
        for (let j = i; j < ids.length; j++) {
          const p = positions.get(ids[j])!;
          p.cx += delta;
        }
      }
    }
  }

  return nodes.map((n) => {
    const p = positions.get(n.id)!;
    return {
      ...n,
      width: p.w,
      // React Flow position is top-left
      x: p.cx - p.w / 2,
      y: p.y * V_GAP,
    };
  });
}
