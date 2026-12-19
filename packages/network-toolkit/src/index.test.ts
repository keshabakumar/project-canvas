import { describe, expect, it } from "vitest";
import {
  TOPOLOGY_TEMPLATES,
  addLinkIfUnique,
  exportTopologyToSvg,
  removeNodeFromTopology,
} from "./index";

describe("network-toolkit", () => {
  it("loads valid starter topology templates", () => {
    expect(TOPOLOGY_TEMPLATES.length).toBeGreaterThanOrEqual(2);
    for (const tpl of TOPOLOGY_TEMPLATES) {
      expect(tpl.nodes.length).toBeGreaterThan(0);
      const ids = new Set(tpl.nodes.map((n) => n.id));
      for (const link of tpl.links) {
        expect(ids.has(link.fromId)).toBe(true);
        expect(ids.has(link.toId)).toBe(true);
      }
    }
  });

  it("removes connected links when deleting a node", () => {
    const base = TOPOLOGY_TEMPLATES[0]!;
    const updated = removeNodeFromTopology(base, "csw-1");
    expect(updated.nodes.some((n) => n.id === "csw-1")).toBe(false);
    expect(updated.links.some((l) => l.fromId === "csw-1" || l.toId === "csw-1")).toBe(false);
  });

  it("prevents self-loops and duplicate links", () => {
    const base = TOPOLOGY_TEMPLATES[0]!;
    expect(addLinkIfUnique(base, "fw-1", "fw-1").links).toHaveLength(base.links.length);
    expect(addLinkIfUnique(base, "fw-1", "csw-1").links).toHaveLength(base.links.length);
    expect(addLinkIfUnique(base, "sw-1", "srv-1", "Mgmt").links).toHaveLength(
      base.links.length + 1,
    );
  });

  it("exports valid escaped SVG markup", () => {
    const svg = exportTopologyToSvg(TOPOLOGY_TEMPLATES[0]!);
    expect(svg.startsWith("<svg ")).toBe(true);
    expect(svg).toContain("FW-EDGE-01");
    expect(svg.endsWith("</svg>")).toBe(true);
  });
});
