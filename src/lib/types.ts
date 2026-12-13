export type NodeStatus = "not_reached" | "visited" | "current" | "recorded";

export type VizStep = {
  id: number;
  line: number;
  narrative: string;
  nodeId: string;
  nodeStatus: Record<string, NodeStatus>;
  /** Return values revealed so far (nodeId → printed value), as recursion unwinds */
  nodeReturns?: Record<string, string>;
  callStack: string[];
  locals: Record<string, string>;
  results?: string[];
};

export type Language = "python" | "javascript" | "java" | "go";

export type TreeNodeDef = {
  id: string;
  label: string;
};

export type TreeEdgeDef = {
  id: string;
  source: string;
  target: string;
  label: string;
};

export type AlgorithmTemplate = {
  id: string;
  name: string;
  description: string;
  inputLabel: string;
  code: Record<Language, string>;
  nodes: TreeNodeDef[];
  edges: TreeEdgeDef[];
  steps: VizStep[];
};

export const LANGUAGE_LABELS: Record<Language, string> = {
  python: "Python",
  javascript: "JavaScript",
  java: "Java",
  go: "Go",
};

export const LANGUAGE_MONACO: Record<Language, string> = {
  python: "python",
  javascript: "javascript",
  java: "java",
  go: "go",
};
