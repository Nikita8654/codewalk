"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { NodeStatus } from "@/lib/types";

export type TreeNodeData = {
  label: string;
  status: NodeStatus;
  /** Shown when this call has returned (as the stack unwinds) */
  returnValue?: string;
  width?: number;
};

const STATUS_CLASS: Record<NodeStatus, string> = {
  not_reached: "node-not-reached",
  visited: "node-visited",
  current: "node-current",
  recorded: "node-recorded",
};

export function TreeNodeView({ data }: NodeProps) {
  const d = data as TreeNodeData;
  const style = d.width ? { width: d.width, maxWidth: d.width } : undefined;

  return (
    <div
      className={`tree-node ${STATUS_CLASS[d.status] ?? "node-not-reached"}`}
      style={style}
      title={d.returnValue != null ? `${d.label} → ${d.returnValue}` : d.label}
    >
      <Handle type="target" position={Position.Top} className="!bg-transparent !border-0 !w-1 !h-1" />
      <span className="tree-node-label">{d.label}</span>
      {d.returnValue != null && d.returnValue !== "" && (
        <span className="tree-node-return">→ {d.returnValue}</span>
      )}
      <Handle type="source" position={Position.Bottom} className="!bg-transparent !border-0 !w-1 !h-1" />
    </div>
  );
}
