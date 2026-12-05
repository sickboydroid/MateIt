import { Chess, DEFAULT_POSITION, validateFen } from "chess.js";

export const BOARD_SELECTOR = "wc-chess-board, chess-board";
export const LIST_SELECTOR = "wc-move-list, wc-simple-move-list, wc-vertical-move-list";
const MOVE_SELECTOR = "[data-node], .node";
const START_PLACEMENT = placementOf(DEFAULT_POSITION);
const FILES = "abcdefgh";

function placementOf(fen) {
  return fen.split(" ", 1)[0];
}

export function formatSuggestedMove(fen, move) {
  const from = move.slice(0, 2);
  const to = move.slice(2, 4);
  const promotion = move[4];
  try {
    return new Chess(fen).move({ from, to, promotion }).san;
  } catch {
    return `${from} → ${to}${promotion ? `=${promotion.toUpperCase()}` : ""}`;
  }
}

function readBoard(board) {
  const squares = new Map();
  for (const piece of board.querySelectorAll(".piece")) {
    const classes = [...piece.classList];
    const square = classes.find((token) => /^square-[1-8]{2}$/.test(token));
    const code = classes.find((token) => /^[wb][pnbrqk]$/.test(token));
    if (!square || !code) continue;
    const key = square.slice(-2);
    if (squares.has(key)) return null;
    squares.set(key, code[0] === "w" ? code[1].toUpperCase() : code[1]);
  }
  const pieces = [...squares.values()];
  if (pieces.filter((piece) => piece === "K").length !== 1 ||
      pieces.filter((piece) => piece === "k").length !== 1) return null;

  const layout = Array.from({ length: 8 }, (_, row) =>
    Array.from({ length: 8 }, (_, file) => squares.get(`${file + 1}${8 - row}`) || "1")
      .join("")
      .replace(/1+/g, (empty) => String(empty.length))
  ).join("/");
  return { layout, squares };
}

function readLastMove(board, squares) {
  // Focus Mode removes the timeline, but Chess.com still marks the last move.
  const marked = [...board.querySelectorAll('.highlight[data-test-type="highlight"]')]
    .map((node) => [...node.classList].find((token) => /^square-[1-8]{2}$/.test(token))?.slice(-2));
  if (marked.length !== 2 || marked.some((square) => !square)) return null;
  const from = marked.find((square) => !squares.has(square));
  const to = marked.find((square) => squares.has(square));
  if (!from || !to) return null;

  const piece = squares.get(to);
  const turn = piece === piece.toUpperCase() ? "b" : "w";
  const file = FILES[Number(to[0]) - 1];
  const doublePawnPush = from[0] === to[0] &&
    ((piece === "P" && from[1] === "2" && to[1] === "4") ||
     (piece === "p" && from[1] === "7" && to[1] === "5"));
  const enPassant = doublePawnPush ? file + (turn === "b" ? "3" : "6") : "-";
  return { turn, enPassant };
}

function notation(node) {
  const content = node.querySelector(".node-highlight-content") || node;
  const figurine = content.querySelector("[data-figurine]")?.getAttribute("data-figurine") || "";
  const text = content.textContent.trim();
  return (figurine && !text.startsWith(figurine) ? figurine + text : text)
    .replace(/[!?]+$/, "");
}

function readLine(list) {
  const nodes = [...(list?.querySelectorAll(MOVE_SELECTOR) || [])];
  const selected = nodes.find((node) =>
    node.matches(".selected, [aria-current='true']") || node.querySelector(".selected, [aria-current='true']")
  );
  const mainLine = nodes.filter((node) => !node.closest(".variation-line"));
  const selectedIndex = mainLine.indexOf(selected);
  let line = selectedIndex < 0 ? mainLine : mainLine.slice(0, selectedIndex + 1);

  const variations = [];
  for (let variation = selected?.closest(".variation-line"); variation;
    variation = variation.parentElement.closest(".variation-line")) {
    variations.unshift(variation);
  }
  for (const variation of variations) {
    const branch = nodes.filter((node) => node.closest(".variation-line") === variation);
    const first = branch[0];
    const numberText = first?.closest(".inline-move")?.querySelector(".move-number")?.textContent;
    const moveNumber = Number.parseInt(numberText, 10);
    if (!moveNumber) return [];
    const start = (moveNumber - 1) * 2 + Number(first.classList.contains("black-move"));
    if (start > line.length) return [];
    const end = branch.indexOf(selected);
    line = line.slice(0, start).concat(end < 0 ? branch : branch.slice(0, end + 1));
  }

  return line.map(notation);
}

export class PositionReader {
  constructor() {
    this.reset();
  }

  reset() {
    this.previous = DEFAULT_POSITION;
    this.moves = [];
    this.positions = [DEFAULT_POSITION];
    this.game = new Chess();
    this.key = null;
    this.fen = null;
  }

  read(board, list) {
    const position = readBoard(board);
    const layout = position?.layout;
    const exposedFen = board.getAttribute("data-fen") || board.getAttribute("fen") || "";
    const moves = readLine(list);
    const lastMove = !moves.length && position ? readLastMove(board, position.squares) : null;
    const key = JSON.stringify([layout, exposedFen, moves, lastMove]);
    if (key === this.key) return this.fen;
    this.key = key;

    this.fen = this.resolve(layout, exposedFen, moves, lastMove);
    if (this.fen) this.previous = this.fen;
    return this.fen;
  }

  resolve(layout, exposedFen, moves, lastMove) {
    if (exposedFen && (!layout || placementOf(exposedFen) === layout)) {
      try {
        return new Chess(exposedFen).fen();
      } catch {
        // Try the move list when the board publishes an invalid FEN.
      }
    }
    if (!layout) return null;

    // Replay only the changed suffix. Keep the earlier positions for navigation.
    // Keep the last known line when the page temporarily unmounts its move list.
    if (moves.length) {
      let common = 0;
      while (common < moves.length && moves[common] === this.moves[common]) common++;
      while (this.moves.length > common) {
        this.game.undo();
        this.moves.pop();
        this.positions.pop();
      }
      for (const move of moves.slice(common)) {
        try {
          const played = this.game.move(move);
          this.moves.push(move);
          this.positions.push(played.after);
        } catch {
          break;
        }
      }
      const listed = this.positions.at(-1);
      if (this.moves.length === moves.length && placementOf(listed) === layout) return listed;
    }

    const matches = (fen) => placementOf(fen) === layout && (!lastMove || fen.split(" ")[1] === lastMove.turn);
    if (matches(this.previous)) return this.previous;

    const known = this.positions.findLast(matches);
    if (known && layout !== START_PLACEMENT) return known;

    // A board can update without a move list. Only accept an unambiguous legal move.
    const next = new Chess(this.previous).moves({ verbose: true })
      .filter((move) => matches(move.after));
    if (next.length === 1) return next[0].after;
    if (layout === START_PLACEMENT) return DEFAULT_POSITION;
    if (!lastMove) return null;

    // A position opened midgame has no reliable castling history until the list returns.
    const fallback = `${layout} ${lastMove.turn} - ${lastMove.enPassant} 0 1`;
    return validateFen(fallback).ok ? new Chess(fallback).fen() : null;
  }
}
