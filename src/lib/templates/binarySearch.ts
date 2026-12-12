import { StepBuilder } from "../stepBuilder";
import type { AlgorithmTemplate, Language, TreeEdgeDef, TreeNodeDef } from "../types";

const ARR = [1, 3, 5, 7, 9, 11, 13];
const TARGET = 11;

function nodeId(lo: number, hi: number): string {
  return `bs_${lo}_${hi}`;
}

function buildTree(): { nodes: TreeNodeDef[]; edges: TreeEdgeDef[] } {
  const nodes: TreeNodeDef[] = [];
  const edges: TreeEdgeDef[] = [];
  const seen = new Set<string>();

  function walk(lo: number, hi: number, parent: string | null, edgeLabel: string) {
    if (lo > hi) {
      const id = `miss_${lo}_${hi}`;
      if (!seen.has(id)) {
        seen.add(id);
        nodes.push({ id, label: "∅" });
      }
      if (parent) {
        edges.push({ id: `${parent}->${id}`, source: parent, target: id, label: edgeLabel });
      }
      return;
    }
    const id = nodeId(lo, hi);
    if (!seen.has(id)) {
      seen.add(id);
      const mid = Math.floor((lo + hi) / 2);
      nodes.push({ id, label: `[${lo}..${hi}] mid=${ARR[mid]}` });
    }
    if (parent) {
      edges.push({ id: `${parent}->${id}`, source: parent, target: id, label: edgeLabel });
    }
    const mid = Math.floor((lo + hi) / 2);
    if (ARR[mid] === TARGET) return;
    if (ARR[mid] > TARGET) {
      walk(lo, mid - 1, id, "go left");
    } else {
      walk(mid + 1, hi, id, "go right");
    }
  }

  walk(0, ARR.length - 1, null, "");
  return { nodes, edges };
}

const { nodes, edges } = buildTree();

function generateSteps() {
  const b = new StepBuilder(nodes.map((n) => n.id));

  function search(lo: number, hi: number, frames: string[]): number {
    const id = lo > hi ? `miss_${lo}_${hi}` : nodeId(lo, hi);
    const stack = [...frames, `search(${lo}, ${hi})`];
    b.setCurrent(id);
    b.emit({
      line: 2,
      narrative: `Enter search(lo=${lo}, hi=${hi}).`,
      nodeId: id,
      callStack: stack,
      locals: {
        lo: String(lo),
        hi: String(hi),
        target: String(TARGET),
        arr: `[${ARR.join(", ")}]`,
      },
    });

    b.emit({
      line: 3,
      narrative:
        lo > hi
          ? `lo (${lo}) > hi (${hi}) — target not in this range.`
          : `Range is valid. Compute mid.`,
      nodeId: id,
      callStack: stack,
      locals: { lo: String(lo), hi: String(hi), target: String(TARGET) },
    });

    if (lo > hi) {
      b.record(id);
      b.emit({
        line: 4,
        narrative: "Return -1 (not found).",
        nodeId: id,
        callStack: stack,
        locals: { result: "-1" },
      });
      return -1;
    }

    const mid = Math.floor((lo + hi) / 2);
    b.emit({
      line: 6,
      narrative: `mid = (${lo} + ${hi}) // 2 = ${mid}. arr[mid] = ${ARR[mid]}.`,
      nodeId: id,
      callStack: stack,
      locals: {
        lo: String(lo),
        hi: String(hi),
        mid: String(mid),
        "arr[mid]": String(ARR[mid]),
        target: String(TARGET),
      },
    });

    b.emit({
      line: 7,
      narrative:
        ARR[mid] === TARGET
          ? `arr[mid] == target. Found ${TARGET} at index ${mid}.`
          : ARR[mid] > TARGET
            ? `arr[mid] (${ARR[mid]}) > target (${TARGET}) — search left half.`
            : `arr[mid] (${ARR[mid]}) < target (${TARGET}) — search right half.`,
      nodeId: id,
      callStack: stack,
      locals: {
        mid: String(mid),
        "arr[mid]": String(ARR[mid]),
        target: String(TARGET),
      },
    });

    if (ARR[mid] === TARGET) {
      b.record(id);
      b.emit({
        line: 8,
        narrative: `Return index ${mid}.`,
        nodeId: id,
        callStack: stack,
        locals: { result: String(mid) },
        results: [String(mid)],
      });
      return mid;
    }

    if (ARR[mid] > TARGET) {
      b.emit({
        line: 9,
        narrative: `Recurse left: search(${lo}, ${mid - 1}).`,
        nodeId: id,
        callStack: stack,
        locals: { lo: String(lo), hi: String(mid - 1) },
      });
      const r = search(lo, mid - 1, stack);
      b.setCurrent(id);
      b.visit(id);
      return r;
    }

    b.emit({
      line: 11,
      narrative: `Recurse right: search(${mid + 1}, ${hi}).`,
      nodeId: id,
      callStack: stack,
      locals: { lo: String(mid + 1), hi: String(hi) },
    });
    const r = search(mid + 1, hi, stack);
    b.setCurrent(id);
    b.visit(id);
    return r;
  }

  const root = nodeId(0, ARR.length - 1);
  b.emit({
    line: 1,
    narrative: `Binary search for ${TARGET} in [${ARR.join(", ")}].`,
    nodeId: root,
    callStack: [],
    locals: { target: String(TARGET) },
  });
  const idx = search(0, ARR.length - 1, []);
  b.visit(root);
  b.emit({
    line: 1,
    narrative:
      idx >= 0
        ? `Done. Found ${TARGET} at index ${idx}.`
        : `Done. ${TARGET} was not found.`,
    nodeId: root,
    callStack: [],
    locals: { result: String(idx) },
    results: [String(idx)],
  });

  return b.build();
}

const CODE: Record<Language, string> = {
  java: `int search(int lo, int hi) {
  if (lo > hi) {
    return -1;
  }
  int mid = (lo + hi) / 2;
  if (arr[mid] == target) {
    return mid;
  }
  if (arr[mid] > target) {
    return search(lo, mid - 1);
  }
  return search(mid + 1, hi);
}`,
  python: `def search(lo, hi):
    if lo > hi:
        return -1
    mid = (lo + hi) // 2
    if arr[mid] == target:
        return mid
    if arr[mid] > target:
        return search(lo, mid - 1)
    return search(mid + 1, hi)`,
  javascript: `function search(lo, hi) {
  if (lo > hi) {
    return -1;
  }
  const mid = Math.floor((lo + hi) / 2);
  if (arr[mid] === target) {
    return mid;
  }
  if (arr[mid] > target) {
    return search(lo, mid - 1);
  }
  return search(mid + 1, hi);
}`,
  go: `func search(lo, hi int) int {
  if lo > hi {
    return -1
  }
  mid := (lo + hi) / 2
  if arr[mid] == target {
    return mid
  }
  if arr[mid] > target {
    return search(lo, mid-1)
  }
  return search(mid+1, hi)
}`,
};

export const binarySearchTemplate: AlgorithmTemplate = {
  id: "binary-search",
  name: "Binary Search",
  description: "Recursive binary search for 11 in a sorted array.",
  inputLabel: "arr = [1, 3, 5, 7, 9, 11, 13], target = 11",
  code: CODE,
  nodes,
  edges,
  steps: generateSteps(),
};
