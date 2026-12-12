import { StepBuilder } from "../stepBuilder";
import type { AlgorithmTemplate, Language, TreeEdgeDef, TreeNodeDef } from "../types";

const N = 5;

function nodeId(n: number, path: string): string {
  return `f${n}_${path || "r"}`;
}

function buildTree(): { nodes: TreeNodeDef[]; edges: TreeEdgeDef[] } {
  const nodes: TreeNodeDef[] = [];
  const edges: TreeEdgeDef[] = [];
  const seen = new Set<string>();

  function walk(n: number, path: string, parent: string | null, edgeLabel: string) {
    const id = nodeId(n, path);
    if (!seen.has(id)) {
      seen.add(id);
      nodes.push({ id, label: `fib(${n})` });
    }
    if (parent) {
      edges.push({
        id: `${parent}->${id}`,
        source: parent,
        target: id,
        label: edgeLabel,
      });
    }
    if (n <= 1) return;
    walk(n - 1, path + "L", id, "n-1");
    walk(n - 2, path + "R", id, "n-2");
  }

  walk(N, "", null, "");
  return { nodes, edges };
}

const { nodes, edges } = buildTree();

function generateSteps() {
  const b = new StepBuilder(nodes.map((n) => n.id));
  let callCount = 0;

  function fib(n: number, path: string, frames: string[]): number {
    const id = nodeId(n, path);
    callCount += 1;
    const stack = [...frames, `fib(${n})`];
    b.setCurrent(id);
    b.emit({
      line: 2,
      narrative: `Enter fib(${n}). Call #${callCount}.`,
      nodeId: id,
      callStack: stack,
      locals: { n: String(n) },
    });

    b.emit({
      line: 3,
      narrative:
        n <= 1
          ? `Base case: n = ${n} ≤ 1, return ${n}.`
          : `n = ${n} > 1, so compute fib(${n - 1}) + fib(${n - 2}).`,
      nodeId: id,
      callStack: stack,
      locals: { n: String(n) },
    });

    if (n <= 1) {
      b.record(id);
      b.emit({
        line: 4,
        narrative: `Return ${n} from fib(${n}).`,
        nodeId: id,
        callStack: stack,
        locals: { n: String(n), result: String(n) },
      });
      return n;
    }

    b.emit({
      line: 6,
      narrative: `Recurse left: fib(${n - 1}).`,
      nodeId: id,
      callStack: stack,
      locals: { n: String(n) },
    });
    const left = fib(n - 1, path + "L", stack);
    b.setCurrent(id);
    b.emit({
      line: 6,
      narrative: `fib(${n - 1}) returned ${left}. Now recurse right: fib(${n - 2}).`,
      nodeId: id,
      callStack: stack,
      locals: { n: String(n), left: String(left) },
    });
    const right = fib(n - 2, path + "R", stack);
    b.setCurrent(id);
    const result = left + right;
    b.record(id);
    b.emit({
      line: 7,
      narrative: `fib(${n}) = ${left} + ${right} = ${result}. Return.`,
      nodeId: id,
      callStack: stack,
      locals: {
        n: String(n),
        left: String(left),
        right: String(right),
        result: String(result),
      },
    });
    b.visit(id);
    return result;
  }

  const root = nodeId(N, "");
  b.emit({
    line: 1,
    narrative: `Start naive fib(${N}). Watch overlapping subproblems explode.`,
    nodeId: root,
    callStack: [],
    locals: { n: String(N) },
  });
  const answer = fib(N, "", []);
  b.visit(root);
  b.emit({
    line: 1,
    narrative: `Done. fib(${N}) = ${answer} after ${callCount} recursive calls.`,
    nodeId: root,
    callStack: [],
    locals: { result: String(answer), calls: String(callCount) },
    results: [String(answer)],
  });

  return b.build();
}

const CODE: Record<Language, string> = {
  java: `int fib(int n) {
  if (n <= 1) {
    return n;
  }
  return fib(n - 1)
       + fib(n - 2);
}`,
  python: `def fib(n):
    if n <= 1:
        return n
    return fib(n - 1) + fib(n - 2)`,
  javascript: `function fib(n) {
  if (n <= 1) {
    return n;
  }
  return fib(n - 1) + fib(n - 2);
}`,
  go: `func fib(n int) int {
  if n <= 1 {
    return n
  }
  return fib(n-1) + fib(n-2)
}`,
};

export const fibonacciTemplate: AlgorithmTemplate = {
  id: "fibonacci",
  name: "Fibonacci (naive)",
  description: "Classic tree recursion for fib(5) — no memoization.",
  inputLabel: "n = 5",
  code: CODE,
  nodes,
  edges,
  steps: generateSteps(),
};
