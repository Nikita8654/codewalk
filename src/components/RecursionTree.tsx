"use client";

import { useEffect, useMemo } from "react";
import {
  Background,
  Controls,
  ReactFlow,
  MarkerType,
  useEdgesState,
  useNodesState,
  useReactFlow,
  ReactFlowProvider,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { layoutTree } from "@/lib/layoutTree";
import type { NodeStatus, TreeEdgeDef, TreeNodeDef } from "@/lib/types";
import { TreeNodeView, type TreeNodeData } from "./TreeNodeView";

const nodeTypes = { treeNode: TreeNodeView };

type Props = {
  nodes: TreeNodeDef[];
  edges: TreeEdgeDef[];
  nodeStatus: Record<string, NodeStatus>;
  nodeReturns?: Record<string, string>;
  activeNodeId: string;
};

function RecursionTreeInner({
  nodes,
  edges,
  nodeStatus,
  nodeReturns,
  activeNodeId,
}: Props) {
  const { fitView } = useReactFlow();
  const positioned = useMemo(() => layoutTree(nodes, edges), [nodes, edges]);

  const initialNodes: Node[] = useMemo(
    () =>
      positioned.map((n) => ({
        id: n.id,
        type: "treeNode",
        position: { x: n.x, y: n.y },
        style: { width: n.width },
        data: {
          label: n.label,
          status: nodeStatus[n.id] ?? "not_reached",
          returnValue: nodeReturns?.[n.id],
          width: n.width,
        } satisfies TreeNodeData,
        draggable: false,
        selectable: false,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [positioned],
  );

  const initialEdges: Edge[] = useMemo(
    () =>
      edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label,
        type: "smoothstep",
        animated: false,
        style: { stroke: "#5a6a7a", strokeWidth: 1.25 },
        labelStyle: {
          fill: "#9aabbc",
          fontSize: 10,
          fontFamily: "var(--font-sans)",
        },
        labelBgStyle: { fill: "#161b22", fillOpacity: 0.85 },
        labelBgPadding: [4, 3] as [number, number],
        labelBgBorderRadius: 4,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 14,
          height: 14,
          color: "#5a6a7a",
        },
      })),
    [edges],
  );

  const [rfNodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [rfEdges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    setNodes(
      positioned.map((n) => ({
        id: n.id,
        type: "treeNode",
        position: { x: n.x, y: n.y },
        style: { width: n.width },
        data: {
          label: n.label,
          status: nodeStatus[n.id] ?? "not_reached",
          returnValue: nodeReturns?.[n.id],
          width: n.width,
        } satisfies TreeNodeData,
        draggable: false,
        selectable: false,
      })),
    );
  }, [positioned, nodeStatus, nodeReturns, setNodes]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      fitView({ padding: 0.18, duration: 200 });
    }, 40);
    return () => window.clearTimeout(t);
  }, [positioned, fitView]);

  useEffect(() => {
    setEdges(
      edges.map((e) => {
        const active =
          e.target === activeNodeId ||
          (nodeStatus[e.target] !== "not_reached" &&
            (nodeStatus[e.source] === "current" ||
              nodeStatus[e.source] === "visited" ||
              nodeStatus[e.source] === "recorded"));
        const ret = nodeReturns?.[e.target];
        const label =
          ret != null && ret !== ""
            ? `${e.label || "call"}  ↩ ${ret}`
            : e.label;
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          label,
          type: "smoothstep" as const,
          animated: e.target === activeNodeId,
          style: {
            stroke: active ? "#c9a227" : "#3d4a57",
            strokeWidth: active ? 1.6 : 1.1,
            opacity: active || nodeStatus[e.target] !== "not_reached" ? 1 : 0.35,
          },
          labelStyle: {
            fill: ret != null ? "#a8d4bc" : active ? "#e8d48b" : "#7a8a9a",
            fontSize: 10,
            fontFamily: "var(--font-mono)",
          },
          labelBgStyle: { fill: "#12161c", fillOpacity: 0.92 },
          labelBgPadding: [4, 3] as [number, number],
          labelBgBorderRadius: 4,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 14,
            height: 14,
            color: active ? "#c9a227" : "#3d4a57",
          },
        };
      }),
    );
  }, [edges, activeNodeId, nodeStatus, nodeReturns, setEdges]);

  return (
    <div className="tree-canvas">
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.18 }}
        minZoom={0.2}
        maxZoom={1.6}
        proOptions={{ hideAttribution: true }}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        panOnScroll
      >
        <Background color="#2a3340" gap={22} size={1} />
        <Controls
          showInteractive={false}
          className="!bg-[#1a2028] !border-[#2e3a48] !shadow-none [&>button]:!bg-[#1a2028] [&>button]:!border-[#2e3a48] [&>button]:!fill-[#c5d0dc]"
        />
      </ReactFlow>
    </div>
  );
}

export function RecursionTree(props: Props) {
  return (
    <ReactFlowProvider>
      <RecursionTreeInner {...props} />
    </ReactFlowProvider>
  );
}
