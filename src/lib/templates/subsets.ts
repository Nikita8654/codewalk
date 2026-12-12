import { formatList, formatResults, StepBuilder } from "../stepBuilder";
import type { AlgorithmTemplate, Language, TreeEdgeDef, TreeNodeDef } from "../types";

const NUMS = [1, 2, 3];

/** Decision path string → node id. "" = root. 't' take, 's' skip. */
function nodeId(path: string): string {
  return path === "" ? "root" : path;
}

function labelFor(path: string): string {
  const cur: number[] = [];
  for (let i = 0; i < path.length; i++) {
    if (path[i] === "t") cur.push(NUMS[i]);
  }
  return formatList(cur);
}

function buildTree(): { nodes: TreeNodeDef[]; edges: TreeEdgeDef[] } {
  const nodes: TreeNodeDef[] = [];
  const edges: TreeEdgeDef[] = [];

  function walk(path: string, depth: number) {
    const id = nodeId(path);
    nodes.push({ id, label: labelFor(path) });
    if (depth >= NUMS.length) return;

    const take = path + "t";
    const skip = path + "s";
    edges.push({
      id: `${id}->${take}`,
      source: id,
      target: take,
      label: `take ${NUMS[depth]}`,
    });
    edges.push({
      id: `${id}->${skip}`,
      source: id,
      target: skip,
      label: "skip",
    });
    walk(take, depth + 1);
    walk(skip, depth + 1);
  }

  walk("", 0);
  return { nodes, edges };
}

const { nodes, edges } = buildTree();

function generateSteps(): ReturnType<StepBuilder["build"]> {
  const b = new StepBuilder(nodes.map((n) => n.id));
  const cur: number[] = [];
  const res: number[][] = [];

  function locals(idx: number) {
    return {
      cur: cur.length === 0 ? "empty" : formatList(cur),
      idx: String(idx),
      "nums.length": String(NUMS.length),
    };
  }

  function stack(path: string): string[] {
    const frames: string[] = [];
    for (let d = 0; d <= path.length; d++) {
      frames.push(`solve(${d})`);
    }
    return frames;
  }

  function solve(idx: number, path: string) {
    const id = nodeId(path);
    b.setCurrent(id);
    b.emit({
      line: 2,
      narrative: `Enter solve(${idx}). Path so far: ${formatList(cur)}.`,
      nodeId: id,
      callStack: stack(path),
      locals: locals(idx),
      results: formatResults(res),
    });

    b.emit({
      line: 3,
      narrative:
        idx === NUMS.length
          ? `solve(${idx}): idx == ${NUMS.length}, base case — record the subset.`
          : `solve(${idx}): idx ${idx} < ${NUMS.length}, so decide on nums[${idx}] = ${NUMS[idx]}.`,
      nodeId: id,
      callStack: stack(path),
      locals: locals(idx),
      results: formatResults(res),
    });

    if (idx === NUMS.length) {
      res.push([...cur]);
      b.record(id);
      b.emit({
        line: 4,
        narrative: `Record subset ${formatList(cur)}. res now has ${res.length} subset(s).`,
        nodeId: id,
        callStack: stack(path),
        locals: locals(idx),
        results: formatResults(res),
      });
      b.emit({
        line: 5,
        narrative: `Return from solve(${idx}).`,
        nodeId: id,
        callStack: stack(path),
        locals: locals(idx),
        results: formatResults(res),
      });
      return;
    }

    b.emit({
      line: 7,
      narrative: `Take nums[${idx}] = ${NUMS[idx]}: append to cur.`,
      nodeId: id,
      callStack: stack(path),
      locals: locals(idx),
      results: formatResults(res),
    });
    cur.push(NUMS[idx]);
    b.emit({
      line: 8,
      narrative: `cur is now ${formatList(cur)}. Recurse into solve(${idx + 1}) on the take branch.`,
      nodeId: id,
      callStack: stack(path),
      locals: locals(idx),
      results: formatResults(res),
    });
    solve(idx + 1, path + "t");
    b.setCurrent(id);
    b.emit({
      line: 9,
      narrative: `Back from take branch. Undo: remove ${NUMS[idx]} from cur.`,
      nodeId: id,
      callStack: stack(path),
      locals: locals(idx),
      results: formatResults(res),
    });
    cur.pop();
    b.emit({
      line: 10,
      narrative: `cur restored to ${cur.length === 0 ? "empty" : formatList(cur)}. Now try the skip branch.`,
      nodeId: id,
      callStack: stack(path),
      locals: locals(idx),
      results: formatResults(res),
    });

    b.emit({
      line: 11,
      narrative: `Skip nums[${idx}] = ${NUMS[idx]}. Recurse into solve(${idx + 1}).`,
      nodeId: id,
      callStack: stack(path),
      locals: locals(idx),
      results: formatResults(res),
    });
    solve(idx + 1, path + "s");
    b.setCurrent(id);
    b.visit(id);
    b.emit({
      line: 12,
      narrative: `Both branches done for idx ${idx}. Return from solve(${idx}).`,
      nodeId: id,
      callStack: stack(path),
      locals: locals(idx),
      results: formatResults(res),
    });
  }

  b.emit({
    line: 1,
    narrative: "Start subsets([1, 2, 3]). Call solve(0) with an empty path.",
    nodeId: "root",
    callStack: [],
    locals: { cur: "empty" },
    results: [],
  });
  solve(0, "");
  b.visit("root");
  b.emit({
    line: 1,
    narrative: `Done. Power set has ${res.length} subsets: ${formatResults(res).join(", ")}.`,
    nodeId: "root",
    callStack: [],
    locals: { cur: "empty" },
    results: formatResults(res),
  });

  return b.build();
}

const CODE: Record<Language, string> = {
  java: `void solve(int idx) {
  if (idx == nums.length) {
    res.add(new ArrayList<>(cur));
    return;
  }
  // take
  cur.add(nums[idx]);
  solve(idx + 1);
  cur.remove(cur.size() - 1);
  // skip
  solve(idx + 1);
}`,
  python: `def solve(idx):
    if idx == len(nums):
        res.append(cur[:])
        return
    # take
    cur.append(nums[idx])
    solve(idx + 1)
    cur.pop()
    # skip
    solve(idx + 1)`,
  javascript: `function solve(idx) {
  if (idx === nums.length) {
    res.push([...cur]);
    return;
  }
  // take
  cur.push(nums[idx]);
  solve(idx + 1);
  cur.pop();
  // skip
  solve(idx + 1);
}`,
  go: `func solve(idx int) {
  if idx == len(nums) {
    cp := append([]int{}, cur...)
    res = append(res, cp)
    return
  }
  // take
  cur = append(cur, nums[idx])
  solve(idx + 1)
  cur = cur[:len(cur)-1]
  // skip
  solve(idx + 1)
}`,
};

export const subsetsTemplate: AlgorithmTemplate = {
  id: "subsets",
  name: "Subsets / Power Set",
  description: "Build every subset of [1, 2, 3] by taking or skipping each element.",
  inputLabel: "[1, 2, 3]",
  code: CODE,
  nodes,
  edges,
  steps: generateSteps(),
};
