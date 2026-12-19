export type NetworkDeviceKind =
  | "router"
  | "core-switch"
  | "switch"
  | "firewall"
  | "server"
  | "load-balancer"
  | "access-point"
  | "cloud"
  | "workstation";

export interface NetworkNode {
  id: string;
  kind: NetworkDeviceKind;
  hostname: string;
  vendor?: string;
  model?: string;
  ipAddress?: string;
  vlan?: number;
  description?: string;
  x: number;
  y: number;
}

export interface NetworkLink {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
  bandwidth?: string;
}

export interface NetworkTopology {
  name: string;
  nodes: NetworkNode[];
  links: NetworkLink[];
}

export interface DeviceCatalogEntry {
  kind: NetworkDeviceKind;
  label: string;
  defaultVendor: string;
  defaultModel: string;
  shortCode: string;
  color: string;
}

export const DEVICE_CATALOG: DeviceCatalogEntry[] = [
  { kind: "cloud", label: "ISP / WAN", defaultVendor: "Generic", defaultModel: "Uplink", shortCode: "WAN", color: "#64748b" },
  { kind: "firewall", label: "Firewall", defaultVendor: "Generic", defaultModel: "FW-200", shortCode: "FW", color: "#ef4444" },
  { kind: "router", label: "Router", defaultVendor: "Generic", defaultModel: "R-1000", shortCode: "RTR", color: "#3b82f6" },
  { kind: "core-switch", label: "Core Switch", defaultVendor: "Generic", defaultModel: "CS-48", shortCode: "CSW", color: "#0ea5e9" },
  { kind: "switch", label: "Access Switch", defaultVendor: "Generic", defaultModel: "SW-24", shortCode: "SW", color: "#22c55e" },
  { kind: "load-balancer", label: "Load Balancer", defaultVendor: "Generic", defaultModel: "LB-100", shortCode: "LB", color: "#a855f7" },
  { kind: "server", label: "Server", defaultVendor: "Generic", defaultModel: "SRV-1U", shortCode: "SRV", color: "#f59e0b" },
  { kind: "access-point", label: "Access Point", defaultVendor: "Generic", defaultModel: "AP-6E", shortCode: "AP", color: "#14b8a6" },
  { kind: "workstation", label: "Workstation", defaultVendor: "Generic", defaultModel: "PC", shortCode: "PC", color: "#94a3b8" },
];

export const TOPOLOGY_TEMPLATES: NetworkTopology[] = [
  {
    name: "Office LAN",
    nodes: [
      { id: "wan-1", kind: "cloud", hostname: "ISP-Uplink", ipAddress: "203.0.113.1/30", x: 380, y: 50 },
      { id: "fw-1", kind: "firewall", hostname: "FW-EDGE-01", ipAddress: "10.0.0.1/24", vlan: 1, x: 380, y: 155 },
      { id: "csw-1", kind: "core-switch", hostname: "CORE-SW-01", ipAddress: "10.0.1.1/24", vlan: 10, x: 380, y: 265 },
      { id: "sw-1", kind: "switch", hostname: "SW-FLOOR-1", ipAddress: "10.0.10.2/24", vlan: 10, x: 180, y: 380 },
      { id: "ap-1", kind: "access-point", hostname: "AP-OFFICE-1", ipAddress: "10.0.20.10/24", vlan: 20, x: 380, y: 380 },
      { id: "srv-1", kind: "server", hostname: "APP-SRV-01", ipAddress: "10.0.30.10/24", vlan: 30, x: 580, y: 380 },
    ],
    links: [
      { id: "l1", fromId: "wan-1", toId: "fw-1", label: "WAN", bandwidth: "1 Gbps" },
      { id: "l2", fromId: "fw-1", toId: "csw-1", label: "Trunk", bandwidth: "10 Gbps" },
      { id: "l3", fromId: "csw-1", toId: "sw-1", label: "VLAN 10", bandwidth: "1 Gbps" },
      { id: "l4", fromId: "csw-1", toId: "ap-1", label: "VLAN 20", bandwidth: "1 Gbps" },
      { id: "l5", fromId: "csw-1", toId: "srv-1", label: "VLAN 30", bandwidth: "10 Gbps" },
    ],
  },
  {
    name: "DMZ & App Tier",
    nodes: [
      { id: "wan-2", kind: "cloud", hostname: "Internet", x: 380, y: 50 },
      { id: "fw-2", kind: "firewall", hostname: "FW-DMZ-01", ipAddress: "192.168.100.1/24", x: 380, y: 160 },
      { id: "lb-1", kind: "load-balancer", hostname: "LB-WEB-01", ipAddress: "172.16.10.5/24", vlan: 100, x: 220, y: 275 },
      { id: "srv-2", kind: "server", hostname: "WEB-01", ipAddress: "172.16.10.11/24", vlan: 100, x: 140, y: 390 },
      { id: "srv-3", kind: "server", hostname: "WEB-02", ipAddress: "172.16.10.12/24", vlan: 100, x: 300, y: 390 },
      { id: "srv-4", kind: "server", hostname: "DB-PRIMARY", ipAddress: "10.10.50.10/24", vlan: 50, x: 540, y: 275 },
    ],
    links: [
      { id: "d1", fromId: "wan-2", toId: "fw-2", bandwidth: "1 Gbps" },
      { id: "d2", fromId: "fw-2", toId: "lb-1", label: "DMZ" },
      { id: "d3", fromId: "lb-1", toId: "srv-2", label: "HTTPS" },
      { id: "d4", fromId: "lb-1", toId: "srv-3", label: "HTTPS" },
      { id: "d5", fromId: "fw-2", toId: "srv-4", label: "VLAN 50" },
    ],
  },
];

export function removeNodeFromTopology(topology: NetworkTopology, nodeId: string): NetworkTopology {
  return {
    ...topology,
    nodes: topology.nodes.filter((n) => n.id !== nodeId),
    links: topology.links.filter((l) => l.fromId !== nodeId && l.toId !== nodeId),
  };
}

export function addLinkIfUnique(
  topology: NetworkTopology,
  fromId: string,
  toId: string,
  label?: string,
): NetworkTopology {
  if (fromId === toId) return topology;
  const exists = topology.links.some(
    (l) =>
      (l.fromId === fromId && l.toId === toId) || (l.fromId === toId && l.toId === fromId),
  );
  if (exists) return topology;

  return {
    ...topology,
    links: [
      ...topology.links,
      {
        id: `link-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fromId,
        toId,
        label,
      },
    ],
  };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function exportTopologyToSvg(topology: NetworkTopology): string {
  const width = 880;
  const height = 520;
  const nodeMap = new Map(topology.nodes.map((n) => [n.id, n]));
  const catalogMap = new Map(DEVICE_CATALOG.map((c) => [c.kind, c]));

  const linkLines = topology.links
    .map((link) => {
      const from = nodeMap.get(link.fromId);
      const to = nodeMap.get(link.toId);
      if (!from || !to) return "";
      const mx = (from.x + to.x) / 2;
      const my = (from.y + to.y) / 2;
      const text = [link.label, link.bandwidth].filter(Boolean).join(" · ");
      return [
        `<line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}" stroke="#64748b" stroke-width="1.5" />`,
        text
          ? `<rect x="${mx - 38}" y="${my - 10}" width="76" height="18" rx="4" fill="#1b1d21" stroke="#334155" stroke-width="1" /><text x="${mx}" y="${my + 3}" text-anchor="middle" font-size="10" fill="#cbd5e1" font-family="sans-serif">${escapeXml(text)}</text>`
          : "",
      ].join("");
    })
    .join("\n  ");

  const nodeShapes = topology.nodes
    .map((node) => {
      const entry = catalogMap.get(node.kind);
      const color = entry?.color ?? "#3b82f6";
      const code = entry?.shortCode ?? "DEV";
      const sub = [node.ipAddress, node.vlan ? `VLAN ${node.vlan}` : undefined]
        .filter(Boolean)
        .join(" · ");
      return [
        `<g transform="translate(${node.x}, ${node.y})">`,
        `  <rect x="-46" y="-24" width="92" height="48" rx="8" fill="#1b1d21" stroke="${color}" stroke-width="1.5" />`,
        `  <text x="0" y="-4" text-anchor="middle" font-size="10" font-weight="600" fill="${color}" font-family="monospace">${escapeXml(code)}</text>`,
        `  <text x="0" y="12" text-anchor="middle" font-size="11" fill="#f1f3f5" font-family="sans-serif">${escapeXml(node.hostname)}</text>`,
        sub
          ? `  <text x="0" y="38" text-anchor="middle" font-size="9.5" fill="#94a3b8" font-family="monospace">${escapeXml(sub)}</text>`
          : "",
        `</g>`,
      ].join("\n");
    })
    .join("\n  ");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `  <rect width="${width}" height="${height}" fill="#111214" />`,
    `  ${linkLines}`,
    `  ${nodeShapes}`,
    `</svg>`,
  ].join("\n");
}
