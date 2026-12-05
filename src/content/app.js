import { DEFAULT_SETTINGS } from "./config.js";
import { BoardObserver } from "./chess/board.js";
import { summarizeEvaluation } from "./chess/evaluation.js";
import { AnalysisPanel } from "./ui/panel.js";
import { LocalEngineService } from "./services/engine.js";
import { Visuals } from "./utils/visuals.js";

const CACHE_SIZE = 96;
const QUICK_DEPTH = 8;
const QUICK_TIME = 120;

export class AnalysisApp {
  constructor() {
    this.settings = { ...DEFAULT_SETTINGS };
    this.engine = new LocalEngineService();
    this.ui = new AnalysisPanel(this.settings, () => this.process());
    this.view = {};
    this.cache = new Map();
    this.request = 0;
    new BoardObserver((view) => {
      const previous = this.view;
      this.view = view;
      this.ui.element.hidden = !view.board;
      if (view.board !== previous.board) {
        this.reading = null;
        if (view.board) this.engine.warm();
      }
      if (view.fen !== previous.fen || view.board !== previous.board) this.process();
      else if (view.flipped !== previous.flipped) this.draw();
    });
  }

  draw() {
    Visuals.drawArrow(this.view.board, this.bestMove, this.view.flipped);
  }

  async process() {
    const { board, fen } = this.view;
    const { mode, limitType, depthVal, timeVal } = this.settings;
    const request = ++this.request;
    this.engine.cancel();
    this.bestMove = null;
    Visuals.clear();
    if (!board || mode === "off") {
      this.reading = null;
      this.ui.showAnalysis({ state: "idle" });
      return;
    }

    const turn = fen?.split(" ")[1];
    const side = mode === "white" ? "w" : "b";
    const ownTurn = turn === side;
    const limit = ownTurn
      ? { type: limitType, value: limitType === "depth" ? depthVal : timeVal }
      : { type: "depth", value: limitType === "depth" ? Math.min(depthVal, QUICK_DEPTH) : QUICK_DEPTH, movetime: QUICK_TIME };

    const render = (state, result) => {
      if (result?.score && (this.reading?.fen !== fen || result.depth >= this.reading.result.depth)) {
        this.reading = { fen, turn, result };
      }
      const evaluation = summarizeEvaluation(this.reading?.result, this.reading?.turn, side);
      const bestMove = ownTurn && result && (state === "ready" || result.depth >= 4) ? result.bestMove : null;
      if (bestMove !== this.bestMove) {
        this.bestMove = bestMove;
        this.draw();
      }
      this.ui.showAnalysis({
        state, ownTurn, limit, result, bestMove, evaluation, mode,
        previous: Boolean(evaluation && this.reading.fen !== fen),
      });
    };

    if (!turn) {
      render("board");
      return;
    }

    const cached = this.cache.get(fen);
    if (cached) {
      this.reading = { fen, turn, result: cached.result };
      if ((!ownTurn && cached.result.score) ||
          (cached.limit.type === limit.type && cached.limit.value === limit.value && cached.limit.movetime === limit.movetime)) {
        render("ready", cached.result);
        return;
      }
    }

    render("search");
    try {
      const result = await this.engine.getBestMove(request, limit, fen, (update) => {
        if (request === this.request) render("search", update);
      });
      if (request !== this.request) return;
      if (result) {
        this.cache.delete(fen);
        this.cache.set(fen, { limit, result });
        if (this.cache.size > CACHE_SIZE) this.cache.delete(this.cache.keys().next().value);
      }
      render(result ? "ready" : "board", result);
    } catch (error) {
      if (request !== this.request) return;
      render("error");
      console.warn("MateIt analysis failed", error);
    }
  }
}
