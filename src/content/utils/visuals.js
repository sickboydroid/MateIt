import { ARROW_COLORS } from "../config.js";

const SVG = "http://www.w3.org/2000/svg";
const MOVE = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/;
const PROMOTIONS = { q: "queen", r: "rook", b: "bishop", n: "knight" };

function svgElement(name, attributes) {
  const element = document.createElementNS(SVG, name);
  for (const [attribute, value] of Object.entries(attributes)) {
    element.setAttribute(attribute, value);
  }
  return element;
}

function coords(square, flipped) {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  return flipped ? [7.5 - file, rank + 0.5] : [file + 0.5, 7.5 - rank];
}

export const Visuals = {
  drawArrow(board, arrow, flipped) {
    document.getElementById("sf-svg-layer")?.remove();
    if (!board || !arrow) return;

    const { move, kind, preview = false } = arrow;
    const match = MOVE.exec(move);
    if (!match) return;
    const [, from, to, promotion] = match;
    const own = kind === "own";
    const color = ARROW_COLORS[kind];
    const label = own ? (preview ? "Suggested move" : "Best move") : "Opponent prediction";
    const promoted = promotion ? `, promotes to ${PROMOTIONS[promotion]}` : "";

    const svg = svgElement("svg", {
      id: "sf-svg-layer",
      viewBox: "0 0 8 8",
      preserveAspectRatio: "none",
      role: "img",
      "aria-label": `${label}, ${from} to ${to}${promoted}`,
    });
    const defs = svgElement("defs", {});
    const head = svgElement("marker", {
      id: "sf-arrow-head",
      viewBox: "0 0 4 4",
      markerWidth: own ? 0.38 : 0.29,
      markerHeight: own ? 0.38 : 0.29,
      markerUnits: "userSpaceOnUse",
      refX: "2",
      refY: "2",
      orient: "auto",
    });
    head.append(svgElement("path", { d: "M0 0 L4 2 L0 4 Z", fill: color }));
    defs.append(head);

    // Apply transparency to the shaft and tip together so the join stays even.
    const shape = svgElement("g", {
      "data-kind": kind,
      "data-preview": preview,
      opacity: own ? (preview ? 0.62 : 0.84) : (preview ? 0.32 : 0.44),
    });
    const [x1, y1] = coords(from, flipped);
    const [x2, y2] = coords(to, flipped);
    shape.append(svgElement("line", {
      x1, y1, x2, y2,
      class: "sf-arrow-line",
      stroke: color,
      "stroke-width": own ? 0.15 : 0.10,
      "stroke-linecap": "round",
      "marker-end": "url(#sf-arrow-head)",
    }));
    svg.append(defs, shape);
    board.append(svg);
  },
};
