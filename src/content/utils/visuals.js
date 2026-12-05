import { ARROW_COLORS } from "../config.js";

const SVG = "http://www.w3.org/2000/svg";
const MOVE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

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

export function arrowLabel({ kind, preview }) {
  if (kind === "reply") return "Opponent reply";
  if (kind === "opponent") return preview ? "Opponent · updating" : "Opponent prediction";
  return preview ? "Your move · updating" : "Your best move";
}

export const Visuals = {
  drawArrows(board, arrows, flipped) {
    document.getElementById("sf-svg-layer")?.remove();
    if (!board) return;

    const visible = arrows.filter(({ move }) => MOVE.test(move));
    if (!visible.length) return;

    const svg = svgElement("svg", {
      id: "sf-svg-layer",
      viewBox: "0 0 8 8",
      preserveAspectRatio: "none",
      role: "img",
      "aria-label": visible.map(arrow => {
        const { move } = arrow;
        const promotion = move[4] ? ` promotes to ${{ q: "queen", r: "rook", b: "bishop", n: "knight" }[move[4]]}` : "";
        return `${arrowLabel(arrow)} · ${move.slice(0, 2)} to ${move.slice(2, 4)}${promotion}`;
      }).join(". "),
    });
    const defs = svgElement("defs", {});
    svg.append(defs);

    // Draw the expected reply underneath the main suggestion on intersecting paths.
    for (const { move, kind, preview = false } of visible.reverse()) {
      const reply = kind === "reply";
      const color = kind === "own" ? ARROW_COLORS.own : ARROW_COLORS.opponent;
      const width = reply ? 0.10 : 0.16;
      const dash = reply ? "0.025 0.17" : preview ? "0.23 0.16" : "none";
      const headId = `sf-arrow-head-${kind}`;
      const arrow = svgElement("g", { "data-kind": kind, "data-preview": preview });
      const marker = svgElement("marker", {
        id: headId,
        viewBox: "0 0 10 10",
        markerUnits: "userSpaceOnUse",
        markerWidth: reply ? 0.30 : 0.45,
        markerHeight: reply ? 0.30 : 0.45,
        refX: "9",
        refY: "5",
        orient: "auto",
      });
      marker.append(svgElement("path", {
        d: "M1 1.5 9 5 1 8.5Z",
        fill: reply || preview ? "#221a2e" : color,
        stroke: reply || preview ? color : "#221a2e",
        "stroke-linejoin": "round",
        "stroke-width": 1.1,
      }));
      defs.append(marker);

      const [x1, y1] = coords(move.slice(0, 2), flipped);
      const [x2, y2] = coords(move.slice(2, 4), flipped);
      const line = { x1, y1, x2, y2, "stroke-dasharray": dash, "stroke-linecap": "round" };
      arrow.append(
        svgElement("line", { ...line, stroke: "#221a2e", "stroke-width": width + 0.07, opacity: 0.85 }),
        svgElement("line", { ...line, class: "sf-arrow-line", stroke: color, "stroke-width": width, "marker-end": `url(#${headId})` }),
      );
      svg.append(arrow);
    }

    board.append(svg);
  },
};
