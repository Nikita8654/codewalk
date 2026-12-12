import { formatList, formatResults, StepBuilder } from "../stepBuilder";
import type { AlgorithmTemplate, Language, TreeEdgeDef, TreeNodeDef } from "../types";

const NUMS = [1, 2, 3];

function nodeId(path: number[]): string {
  return path.length === 0 ? "root" : `p_${path.join("_")}`;
}

function buildTree(): { nodes: TreeNodeDef[]; edges: TreeEdgeDef[] } {
  const nodes: TreeNodeDef[] = [];
  const edges: TreeEdgeDef[] = [];
  const seen = new Set<string>();

  function walk(path: number[], used: Set<number>) {
    const id = nodeId(path);
    if (!seen.has(id)) {
      seen.add(id);
      nodes.push({
        id,
        label: path.length === 0 ? "[]" : formatList(path),
      });
    }
    if (path.length === NUMS.length) return;

    for (const n of NUMS) {
      if (used.has(n)) continue;
      const next = [...path, n];
      const child = nodeId(next);
      edges.push({
        id: `${id}->${child}`,
        source: id,
        target: child,
        label: `pick ${n}`,
      });
      used.add(n);
      walk(next, used);
      used.delete(n);
    }
  }

  walk([], new Set());
  return { nodes, edges };
}

const { nodes, edges } = buildTree();

function generateSteps() {
  const b = new StepBuilder(nodes.map((n) => n.id));
  const cur: number[] = [];
  const res: number[][] = [];
  const used = new Set<number>();

  function locals() {
    return {
      cur: cur.length === 0 ? "empty" : formatList(cur),
      used: used.size === 0 ? "∅" : `{${[...used].sort((a, c) => a - c).join(", ")}}`,
    };
  }

  function stack(): string[] {
    return cur.map((_, i) => `permute(depth=${i})`).concat([`permute(depth=${cur.length})`]);
  }

  function permute() {
    const id = nodeId(cur);
    b.setCurrent(id);
    b.emit({
      line: 2,
      narrative: `Enter permute. Current path: ${cur.length === 0 ? "empty" : formatList(cur)}.`,
      nodeId: id,
      callStack: stack(),
      locals: locals(),
      results: formatResults(res),
    });

    b.emit({
      line: 3,
      narrative:
        cur.length === NUMS.length
          ? `Path is complete (length ${NUMS.length}). Record permutation.`
          : `Need ${NUMS.length - cur.length} more choice(s). Try unused numbers.`,
      nodeId: id,
      callStack: stack(),
      locals: locals(),
      results: formatResults(res),
    });

    if (cur.length === NUMS.length) {
      res.push([...cur]);
      b.record(id);
      b.emit({
        line: 4,
        narrative: `Record ${formatList(cur)}. res has ${res.length} permutation(s).`,
        nodeId: id,
        callStack: stack(),
        locals: locals(),
        results: formatResults(res),
      });
      b.emit({
        line: 5,
        narrative: "Return from complete path.",
        nodeId: id,
        callStack: stack(),
        locals: locals(),
        results: formatResults(res),
      });
      return;
    }

    for (const n of NUMS) {
      if (used.has(n)) {
        b.emit({
          line: 8,
          narrative: `Skip ${n} — already used.`,
          nodeId: id,
          callStack: stack(),
          locals: locals(),
          results: formatResults(res),
        });
        continue;
      }

      b.emit({
        line: 9,
        narrative: `Pick ${n}: mark used and append to cur.`,
        nodeId: id,
        callStack: stack(),
        locals: locals(),
        results: formatResults(res),
      });
      used.add(n);
      cur.push(n);
      b.emit({
        line: 11,
        narrative: `Recurse with cur = ${formatList(cur)}.`,
        nodeId: id,
        callStack: stack().slice(0, -1),
        locals: locals(),
        results: formatResults(res),
      });
      permute();
      b.setCurrent(id);
      cur.pop();
      used.delete(n);
      b.emit({
        line: 12,
        narrative: `Backtrack: remove ${n}. cur = ${cur.length === 0 ? "empty" : formatList(cur)}.`,
        nodeId: id,
        callStack: stack(),
        locals: locals(),
        results: formatResults(res),
      });
    }

    b.visit(id);
    b.emit({
      line: 14,
      narrative: `All choices explored at this depth. Return.`,
      nodeId: id,
      callStack: stack(),
      locals: locals(),
      results: formatResults(res),
    });
  }

  b.emit({
    line: 1,
    narrative: "Start permutations of [1, 2, 3].",
    nodeId: "root",
    callStack: [],
    locals: { cur: "empty" },
    results: [],
  });
  permute();
  b.visit("root");
  b.emit({
    line: 1,
    narrative: `Done. ${res.length} permutations: ${formatResults(res).join(", ")}.`,
    nodeId: "root",
    callStack: [],
    locals: { cur: "empty" },
    results: formatResults(res),
  });

  return b.build();
}

const CODE: Record<Language, string> = {
  java: `void permute() {
  if (cur.size() == nums.length) {
    res.add(new ArrayList<>(cur));
    return;
  }
  for (int n : nums) {
    if (used.contains(n)) continue;
    used.add(n);
    cur.add(n);
    permute();
    cur.remove(cur.size() - 1);
    used.remove(n);
  }
}`,
  python: `def permute():
    if len(cur) == len(nums):
        res.append(cur[:])
        return
    for n in nums:
        if n in used:
            continue
        used.add(n)
        cur.append(n)
        permute()
        cur.pop()
        used.remove(n)`,
  javascript: `function permute() {
  if (cur.length === nums.length) {
    res.push([...cur]);
    return;
  }
  for (const n of nums) {
    if (used.has(n)) continue;
    used.add(n);
    cur.push(n);
    permute();
    cur.pop();
    used.delete(n);
  }
}`,
  go: `func permute() {
  if len(cur) == len(nums) {
    cp := append([]int{}, cur...)
    res = append(res, cp)
    return
  }
  for _, n := range nums {
    if used[n] {
      continue
    }
    used[n] = true
    cur = append(cur, n)
    permute()
    cur = cur[:len(cur)-1]
    used[n] = false
  }
}`,
};

export const permutationsTemplate: AlgorithmTemplate = {
  id: "permutations",
  name: "Permutations",
  description: "Generate all permutations of [1, 2, 3] with backtracking.",
  inputLabel: "[1, 2, 3]",
  code: CODE,
  nodes,
  edges,
  steps: generateSteps(),
};
