import type { NodeStatus, VizStep } from "./types";

/** Mutable helper used by template generators to emit consistent VizSteps. */
export class StepBuilder {
  private steps: VizStep[] = [];
  private status: Record<string, NodeStatus> = {};
  private allNodeIds: string[];

  constructor(nodeIds: string[]) {
    this.allNodeIds = nodeIds;
    for (const id of nodeIds) {
      this.status[id] = "not_reached";
    }
  }

  mark(id: string, status: NodeStatus) {
    this.status[id] = status;
  }

  visit(id: string) {
    const prev = this.status[id];
    if (prev === "not_reached" || prev === "current") {
      this.status[id] = "visited";
    }
  }

  setCurrent(id: string) {
    for (const key of Object.keys(this.status)) {
      if (this.status[key] === "current") {
        this.status[key] = "visited";
      }
    }
    this.status[id] = "current";
  }

  record(id: string) {
    this.status[id] = "recorded";
  }

  emit(partial: {
    line: number;
    narrative: string;
    nodeId: string;
    callStack: string[];
    locals: Record<string, string>;
    results?: string[];
    nodeReturns?: Record<string, string>;
  }) {
    this.steps.push({
      id: this.steps.length + 1,
      line: partial.line,
      narrative: partial.narrative,
      nodeId: partial.nodeId,
      nodeStatus: { ...this.status },
      nodeReturns: partial.nodeReturns ? { ...partial.nodeReturns } : undefined,
      callStack: [...partial.callStack],
      locals: { ...partial.locals },
      results: partial.results ? [...partial.results] : undefined,
    });
  }

  build(): VizStep[] {
    return this.steps;
  }

  snapshotStatus() {
    return { ...this.status };
  }
}

export function formatList(arr: (number | string)[]): string {
  if (arr.length === 0) return "[]";
  return `[${arr.join(", ")}]`;
}

export function formatResults(results: (number | string)[][]): string[] {
  return results.map((r) => formatList(r));
}
