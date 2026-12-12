"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { NodeStatus } from "@/lib/types";

export type TreeNodeData = {
  label: string;
  status: NodeStatus;
};

const STATUS_CLASS: Record<NodeStatus, string> = {
  not_reached: "node-not-reached",
  visited: "node-visited",
  current: "node-current",
  recorded: "node-recorded",
};

export function TreeNodeView({ data }: NodeProps) {
  const d = data as TreeNodeData;
  return (
    <div className={`tree-node ${STATUS_CLASS[d.status] ?? "node-not-reached"}`}>
      <Handle type="target" position={Position.Top} className="!bg-transparent !border-0 !w-1 !h-1" />
      <span className="tree-node-label">{d.label}</span>
      <Handle type="source" position={Position.Bottom} className="!bg-transparent !border-0 !w-1 !h-1" />
    </div>
  );
}
