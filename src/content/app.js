import { DEFAULT_SETTINGS } from "./config.js";
import { BoardObserver } from "./chess/board.js";
import { AnalysisPanel } from "./ui/panel.js";
import { LocalEngineService } from "./services/engine.js";
import { Visuals } from "./utils/visuals.js";

export class AnalysisApp {
  constructor() {
    this.settings = { ...DEFAULT_SETTINGS };
    this.engine = new LocalEngineService();
    this.ui = new AnalysisPanel(this.settings, () => this.process());
    this.view = {};
    this.request = 0;
    new BoardObserver((view) => {
      const previous = this.view;
      this.view = view;
      this.ui.element.hidden = !view.board;
      if (view.fen !== previous.fen || view.board !== previous.board) this.process();
      else if (view.flipped !== previous.flipped) this.draw();
    });
  }

  draw() {
    Visuals.drawArrow(this.view.board, this.result?.bestMove, this.view.flipped);
  }

  async process() {
    const { board, fen } = this.view;
    const { mode, limitType, depthVal, timeVal } = this.settings;
    const turn = mode === "white" ? "w" : "b";
    const limit = { type: limitType, value: limitType === "depth" ? depthVal : timeVal };

    const request = ++this.request;
    this.engine.cancel();
    this.result = null;
    Visuals.clear();
    if (!board || mode === "off" || fen?.split(" ")[1] !== turn) {
      this.ui.showAnalysis("idle");
      return;
    }

    this.ui.showAnalysis("thinking");
    try {
      const result = await this.engine.getBestMove(request, limit, fen);
      // A replaced search can still settle after a new one has started.
      if (request !== this.request) return;
      this.result = result;
      this.draw();
      this.ui.showAnalysis(result ? "result" : "idle", result ?? undefined);
    } catch (error) {
      if (request !== this.request) return;
      this.ui.showAnalysis("error");
      console.warn("MateIt analysis failed", error);
    }
  }
}
