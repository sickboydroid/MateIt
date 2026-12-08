import { DEFAULT_SETTINGS } from "./config.js";
import { BoardObserver } from "./chess/board.js";
import { summarizeEvaluation } from "./chess/evaluation.js";
import { formatSuggestedMove } from "./chess/position.js";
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
      if (["mode", "limitType", "depthVal", "timeVal", "allowEarlyMove"].includes(key)) this.process();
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
    const { showArrows, showOpponentMoves, showMoveText, limitType, finalArrowOnly, animateSearch } = this.settings;
    const preview = this.analysisState === "search";
    const kind = this.arrowSide;
    const hideMove = this.waitingForTimer || (limitType === "depth" && finalArrowOnly && preview);
    const move = !hideMove && (kind === "own" || showOpponentMoves) ? this.bestMove : null;
    const arrow = showArrows && move ? { move, kind, preview, animateSearch } : null;
    Visuals.drawArrow(this.view.board, arrow, this.view.flipped);
    this.ui.showMove(showMoveText && move ? formatSuggestedMove(this.view.fen, move) : "", kind);
  }

  async process() {
    const { board, fen } = this.view;
    const { mode, limitType, depthVal, timeVal, allowEarlyMove } = this.settings;
    const request = ++this.request;
    clearTimeout(this.revealTimer);
    this.waitingForTimer = false;
    this.engine.cancel();
    this.bestMove = null;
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
    const timed = limitType === "time";
    let limit = { type: "depth", value: depthVal };
    if (timed) limit = { type: "time", value: timeVal };
    else if (!ownTurn) limit = { type: "depth", value: Math.min(depthVal, QUICK_DEPTH), movetime: QUICK_TIME };

    const previewDepth = ownTurn && !timed ? Math.ceil(depthVal / 2) : 1;
    let challenger;
    const render = (state, result) => {
      if (result?.score && (this.reading?.fen !== fen || result.depth >= this.reading.result.depth)) {
        this.reading = { fen, turn, result };
      }
      const evaluation = summarizeEvaluation(this.reading?.result, this.reading?.turn, side);
      const previousMove = this.bestMove;
      const previousState = this.analysisState;
      this.analysisState = state;
      if (state !== "search") {
        this.bestMove = state === "ready" ? result?.bestMove : null;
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
      if (this.bestMove !== previousMove || state !== previousState) this.draw();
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
    if (!timed && cached) {
      this.reading = { fen, turn, result: cached.result };
      if ((!ownTurn && cached.result.score) ||
          (cached.limit.value === limit.value && cached.limit.movetime === limit.movetime)) {
        render("ready", cached.result);
        return;
      }
    }

    let heldResult;
    if (timed && !allowEarlyMove) {
      this.waitingForTimer = true;
      this.revealTimer = setTimeout(() => {
        if (request !== this.request) return;
        this.waitingForTimer = false;
        if (heldResult) render("ready", heldResult);
        else this.draw();
      }, timeVal);
    }

    render("search");
    try {
      const result = await this.engine.getBestMove(request, limit, fen, (update) => {
        if (request === this.request) render("search", update);
      });
      if (request !== this.request) return;
      if (!timed && result) {
        this.cache.delete(fen);
        this.cache.set(fen, { limit, result });
        if (this.cache.size > CACHE_SIZE) this.cache.delete(this.cache.keys().next().value);
      }
      if (this.waitingForTimer && result?.bestMove) {
        heldResult = result;
        return;
      }
      clearTimeout(this.revealTimer);
      this.waitingForTimer = false;
      render(result ? "ready" : "board", result);
    } catch (error) {
      if (request !== this.request) return;
      clearTimeout(this.revealTimer);
      this.waitingForTimer = false;
      render("error");
      console.warn("MateIt analysis failed", error);
    }
  }
}
