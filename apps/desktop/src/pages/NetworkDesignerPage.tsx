import React, { useRef, useState } from "react";
import { Download, Link2, Trash2 } from "lucide-react";
import {
  DEVICE_CATALOG,
  TOPOLOGY_TEMPLATES,
  addLinkIfUnique,
  exportTopologyToSvg,
  removeNodeFromTopology,
  type NetworkDeviceKind,
  type NetworkNode,
  type NetworkTopology,
} from "@project-canvas/network-toolkit";
import { useAppStore } from "../stores/useAppStore";

export function NetworkDesignerPage(): React.ReactElement {
  const setStatusMessage = useAppStore((s) => s.setStatusMessage);
  const [topology, setTopology] = useState<NetworkTopology>(TOPOLOGY_TEMPLATES[0]!);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    TOPOLOGY_TEMPLATES[0]?.nodes[1]?.id ?? null,
  );
  const [linkSourceId, setLinkSourceId] = useState<string | null>(null);
  const dragRef = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const catalogMap = new Map(DEVICE_CATALOG.map((c) => [c.kind, c]));
  const selectedNode = topology.nodes.find((n) => n.id === selectedNodeId) ?? null;

  const addDevice = (kind: NetworkDeviceKind) => {
    const entry = catalogMap.get(kind);
    const count = topology.nodes.filter((n) => n.kind === kind).length + 1;
    const node: NetworkNode = {
      id: `${kind}-${Date.now()}`,
      kind,
      hostname: `${entry?.shortCode ?? "DEV"}-${String(count).padStart(2, "0")}`,
      vendor: entry?.defaultVendor,
      model: entry?.defaultModel,
      ipAddress: "10.0.0.1/24",
      vlan: 10,
      x: 160 + ((topology.nodes.length * 40) % 480),
      y: 120 + ((topology.nodes.length * 36) % 280),
    };
    setTopology((prev) => ({ ...prev, nodes: [...prev.nodes, node] }));
    setSelectedNodeId(node.id);
  };

  const updateSelectedNode = (patch: Partial<NetworkNode>) => {
    if (!selectedNodeId) return;
    setTopology((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === selectedNodeId ? { ...n, ...patch } : n)),
    }));
  };

  const svgPoint = (e: { clientX: number; clientY: number }) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * 880,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * 520,
    };
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage(`Exported ${filename}`);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Top bar */}
      <div
        className="flex h-12 shrink-0 flex-wrap items-center justify-between gap-3 border-b px-4"
        style={{ backgroundColor: "var(--bg-sidebar)", borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center gap-2">
          {TOPOLOGY_TEMPLATES.map((tpl) => (
            <button
              key={tpl.name}
              type="button"
              onClick={() => {
                setTopology(tpl);
                setSelectedNodeId(tpl.nodes[0]?.id ?? null);
                setLinkSourceId(null);
              }}
              className="h-7 rounded-md border px-2.5 text-[12px]"
              style={{
                backgroundColor:
                  topology.name === tpl.name ? "var(--bg-active)" : "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              {tpl.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!selectedNodeId) return;
              setLinkSourceId((prev) => (prev === selectedNodeId ? null : selectedNodeId));
            }}
            className="flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12px]"
            style={{
              backgroundColor: linkSourceId ? "var(--accent-soft)" : "var(--bg-surface)",
              borderColor: linkSourceId ? "var(--accent)" : "var(--border-subtle)",
              color: linkSourceId ? "var(--accent-text)" : "var(--text-primary)",
            }}
          >
            <Link2 size={14} strokeWidth={1.5} />
            <span>{linkSourceId ? "Click target node…" : "Connect link"}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadFile(exportTopologyToSvg(topology), `${topology.name}.svg`, "image/svg+xml")
            }
            className="flex h-8 items-center gap-1.5 rounded-md px-3 text-[12px] font-medium"
            style={{ backgroundColor: "var(--accent)", color: "#ffffff" }}
          >
            <Download size={14} strokeWidth={1.5} />
            <span>Export SVG</span>
          </button>
        </div>
      </div>

      {/* Main split */}
      <div className="flex min-h-0 flex-1">
        {/* Device palette */}
        <aside
          className="flex w-44 shrink-0 flex-col gap-1 overflow-y-auto border-r p-3"
          style={{ backgroundColor: "var(--bg-sidebar)", borderColor: "var(--border-subtle)" }}
        >
          <div className="mb-1 px-1 text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
            Add device
          </div>
          {DEVICE_CATALOG.map((entry) => (
            <button
              key={entry.kind}
              type="button"
              onClick={() => addDevice(entry.kind)}
              className="flex h-8 items-center justify-between rounded-md px-2 text-left text-[12px] transition-colors"
              style={{ color: "var(--text-secondary)" }}
            >
              <span>{entry.label}</span>
              <span
                className="font-mono text-[10px] font-medium"
                style={{ color: entry.color }}
              >
                {entry.shortCode}
              </span>
            </button>
          ))}
        </aside>

        {/* Interactive topology canvas */}
        <div className="relative min-w-0 flex-1 overflow-hidden p-4">
          <svg
            ref={svgRef}
            viewBox="0 0 880 520"
            className="h-full w-full rounded-xl border"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              backgroundImage: "radial-gradient(var(--border-strong) 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
            onPointerMove={(e) => {
              const drag = dragRef.current;
              if (!drag) return;
              const pt = svgPoint(e);
              setTopology((prev) => ({
                ...prev,
                nodes: prev.nodes.map((n) =>
                  n.id === drag.id
                    ? {
                        ...n,
                        x: Math.max(54, Math.min(826, pt.x - drag.dx)),
                        y: Math.max(34, Math.min(480, pt.y - drag.dy)),
                      }
                    : n,
                ),
              }));
            }}
            onPointerUp={() => {
              dragRef.current = null;
            }}
          >
            {/* Links */}
            {topology.links.map((link) => {
              const from = topology.nodes.find((n) => n.id === link.fromId);
              const to = topology.nodes.find((n) => n.id === link.toId);
              if (!from || !to) return null;
              const mx = (from.x + to.x) / 2;
              const my = (from.y + to.y) / 2;
              const text = [link.label, link.bandwidth].filter(Boolean).join(" · ");
              return (
                <g key={link.id}>
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke="#64748b"
                    strokeWidth={1.5}
                  />
                  {text ? (
                    <g>
                      <rect
                        x={mx - 38}
                        y={my - 9}
                        width={76}
                        height={18}
                        rx={4}
                        fill="#1b1d21"
                        stroke="#334155"
                        strokeWidth={1}
                      />
                      <text
                        x={mx}
                        y={my + 3}
                        textAnchor="middle"
                        fontSize={10}
                        fill="#cbd5e1"
                      >
                        {text}
                      </text>
                    </g>
                  ) : null}
                </g>
              );
            })}

            {/* Nodes */}
            {topology.nodes.map((node) => {
              const entry = catalogMap.get(node.kind);
              const color = entry?.color ?? "#3b82f6";
              const isSelected = node.id === selectedNodeId;
              const isLinkSrc = node.id === linkSourceId;
              const sub = [node.ipAddress, node.vlan ? `VLAN ${node.vlan}` : undefined]
                .filter(Boolean)
                .join(" · ");

              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  style={{ cursor: "grab" }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (linkSourceId && linkSourceId !== node.id) {
                      setTopology((prev) => addLinkIfUnique(prev, linkSourceId, node.id, "Link"));
                      setLinkSourceId(null);
                      setSelectedNodeId(node.id);
                      return;
                    }
                    setSelectedNodeId(node.id);
                    const pt = svgPoint(e);
                    dragRef.current = { id: node.id, dx: pt.x - node.x, dy: pt.y - node.y };
                  }}
                >
                  <rect
                    x={-48}
                    y={-24}
                    width={96}
                    height={48}
                    rx={8}
                    fill="#16171a"
                    stroke={isLinkSrc ? "#f59e0b" : isSelected ? "#f1f3f5" : color}
                    strokeWidth={isSelected || isLinkSrc ? 2 : 1.5}
                  />
                  <text
                    x={0}
                    y={-5}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={600}
                    fill={color}
                    style={{ fontFamily: "ui-monospace, monospace" }}
                  >
                    {entry?.shortCode ?? "DEV"}
                  </text>
                  <text x={0} y={11} textAnchor="middle" fontSize={11} fill="#f1f3f5">
                    {node.hostname}
                  </text>
                  {sub ? (
                    <text
                      x={0}
                      y={36}
                      textAnchor="middle"
                      fontSize={9.5}
                      fill="#94a3b8"
                      style={{ fontFamily: "ui-monospace, monospace" }}
                    >
                      {sub}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Node inspector */}
        <aside
          className="flex w-60 shrink-0 flex-col gap-3 border-l p-4"
          style={{ backgroundColor: "var(--bg-sidebar)", borderColor: "var(--border-subtle)" }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium" style={{ color: "var(--text-primary)" }}>
              Device inspector
            </span>
            {selectedNode ? (
              <button
                type="button"
                title="Delete device"
                onClick={() => {
                  setTopology((prev) => removeNodeFromTopology(prev, selectedNode.id));
                  setSelectedNodeId(null);
                }}
                style={{ color: "var(--status-danger)" }}
              >
                <Trash2 size={14} strokeWidth={1.5} />
              </button>
            ) : null}
          </div>

          {!selectedNode ? (
            <p className="text-[12px]" style={{ color: "var(--text-muted)" }}>
              Select a node on the canvas to edit hostname, IP, and VLAN metadata
            </p>
          ) : (
            <div className="flex flex-col gap-2.5 text-[12px]">
              <label className="flex flex-col gap-1">
                <span style={{ color: "var(--text-muted)" }}>Hostname</span>
                <input
                  value={selectedNode.hostname}
                  onChange={(e) => updateSelectedNode({ hostname: e.target.value })}
                  className="h-8 rounded-md border px-2 focus:outline-none"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span style={{ color: "var(--text-muted)" }}>IP address</span>
                <input
                  value={selectedNode.ipAddress ?? ""}
                  onChange={(e) => updateSelectedNode({ ipAddress: e.target.value })}
                  className="h-8 rounded-md border px-2 font-mono focus:outline-none"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span style={{ color: "var(--text-muted)" }}>VLAN</span>
                <input
                  type="number"
                  min={1}
                  max={4094}
                  value={selectedNode.vlan ?? ""}
                  onChange={(e) =>
                    updateSelectedNode({
                      vlan: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                  className="h-8 rounded-md border px-2 tabular-nums focus:outline-none"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span style={{ color: "var(--text-muted)" }}>Vendor / Model</span>
                <input
                  value={[selectedNode.vendor, selectedNode.model].filter(Boolean).join(" ")}
                  onChange={(e) => updateSelectedNode({ model: e.target.value, vendor: undefined })}
                  className="h-8 rounded-md border px-2 focus:outline-none"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  downloadFile(
                    JSON.stringify(topology, null, 2),
                    `${topology.name}.topology.json`,
                    "application/json",
                  )
                }
                className="mt-2 h-8 rounded-md border text-[12px]"
                style={{
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                Export JSON
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
