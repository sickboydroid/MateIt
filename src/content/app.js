import { DEFAULT_SETTINGS } from "./config.js";
import { BoardObserver } from "./chess/board.js";
import { summarizeEvaluation } from "./chess/evaluation.js";
import { AnalysisPanel } from "./ui/panel.js";
import { LocalEngineService } from "./services/engine.js";
import { saveSettings } from "./services/settings.js";
import { Visuals } from "./utils/visuals.js";

const CACHE_SIZE = 96;
const QUICK_DEPTH = 8;
const QUICK_TIME = 120;

export class AnalysisApp {
  constructor(preferences = {}) {
    this.settings = { ...DEFAULT_SETTINGS, ...preferences, mode: "off" };
    this.engine = new LocalEngineService();
    this.ui = new AnalysisPanel(this.settings, (key) => {
      if (key !== "mode") saveSettings(this.settings);
      if (key === "mode" || key === "depthVal") this.process();
      else if (key !== "showWinEstimate") this.draw();
    });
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
    const { showArrows, showOpponentArrows, finalArrowOnly } = this.settings;
    const preview = this.analysisState === "search";
    const arrows = [];
    if (this.view.board && showArrows && this.bestMove && (!finalArrowOnly || !preview)) {
      if (this.arrowSide === "own" || showOpponentArrows) {
        arrows.push({ move: this.bestMove, kind: this.arrowSide, preview });
      }
      if (showOpponentArrows && this.replyMove) arrows.push({ move: this.replyMove, kind: "reply" });
    }
    Visuals.drawArrows(this.view.board, arrows, this.view.flipped);
    this.ui.showArrows(arrows);
  }

  async process() {
    const { board, fen } = this.view;
    const { mode, depthVal } = this.settings;
    const request = ++this.request;
    this.engine.cancel();
    this.bestMove = null;
    this.replyMove = null;
    this.analysisState = "idle";
    this.draw();
    if (!board || mode === "off") {
      this.reading = null;
      this.ui.showAnalysis({ state: "idle" });
      return;
    }

    const turn = fen?.split(" ")[1];
    const side = mode === "white" ? "w" : "b";
    const ownTurn = turn === side;
    this.arrowSide = ownTurn ? "own" : "opponent";
    const limit = ownTurn
      ? { type: "depth", value: depthVal }
      : { type: "depth", value: Math.min(depthVal, QUICK_DEPTH), movetime: QUICK_TIME };

    const previewDepth = Math.ceil(limit.value / 2);
    let challenger;
    const render = (state, result) => {
      if (result?.score && (this.reading?.fen !== fen || result.depth >= this.reading.result.depth)) {
        this.reading = { fen, turn, result };
      }
      const evaluation = summarizeEvaluation(this.reading?.result, this.reading?.turn, side);
      const previousMove = this.bestMove;
      const previousReply = this.replyMove;
      const previousState = this.analysisState;
      this.analysisState = state;
      if (state !== "search") {
        this.bestMove = state === "ready" ? result?.bestMove : null;
        this.replyMove = ownTurn && this.bestMove ? result?.reply : null;
      } else if (result?.bestMove && result.depth >= previewDepth) {
        const { bestMove, depth } = result;
        if (!this.bestMove || (challenger?.move === bestMove && depth > challenger.depth)) {
          this.bestMove = bestMove;
          challenger = null;
        } else if (bestMove === this.bestMove) {
          challenger = null;
        } else if (challenger?.move !== bestMove) {
          challenger = { move: bestMove, depth };
        }
      }
      if (this.bestMove !== previousMove || this.replyMove !== previousReply || state !== previousState) this.draw();
      this.ui.showAnalysis({
        state, result, evaluation, mode,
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
          (cached.limit.value === limit.value && cached.limit.movetime === limit.movetime)) {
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
