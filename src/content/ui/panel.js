import { ARROW_COLORS, MAX_DEPTH } from "../config.js";
import { arrowLabel } from "../utils/visuals.js";

const ACTIVITY_DELAY = 180;
const TOGGLES = ["finalArrowOnly", "showArrows", "showOpponentArrows", "showWinEstimate"];

export class AnalysisPanel {
  constructor(settings, onSettingsChange) {
    this.settings = settings;
    this.element = this.render();
    const find = (name) => this.element.querySelector(`#sf-${name}`);
    this.status = find("status");
    this.evalTitle = find("eval-title");
    this.evalMeter = find("eval-meter");
    this.evalText = find("eval-text");
    this.compactEval = find("compact-eval");
    this.arrowKey = find("arrow-key");
    this.bindHeader();
    this.bindSettings(settings, onSettingsChange);
  }

  render() {
    const div = document.createElement("div");
    div.id = "sf-panel";
    div.hidden = true;
    div.innerHTML = `
      <div id="sf-header">
        <div class="sf-brand">
          <span id="sf-title">MateIt</span>
        </div>
        <span id="sf-compact-eval" class="sf-number" hidden></span>
        <div class="sf-header-actions">
          <button type="button" id="sf-settings-btn" class="sf-icon-btn" aria-label="Search settings" aria-expanded="false" aria-controls="sf-settings" title="Search settings"></button>
          <button type="button" id="sf-pin-btn" class="sf-icon-btn" aria-label="Keep panel open" aria-pressed="true" title="Keep panel open"></button>
        </div>
      </div>
      <div id="sf-body">
        <div class="sf-body-clip">
          <div id="sf-content">
            <div class="sf-evaluation">
              <div class="sf-result">
                <span id="sf-eval-title" class="sf-label">Win estimate</span>
                <span id="sf-status" role="status" data-state="idle"></span>
              </div>
              <strong id="sf-eval-text" class="sf-number">—</strong>
              <div id="sf-eval-meter" aria-hidden="true"><span></span></div>
            </div>
            <div id="sf-arrow-key" role="group" aria-label="Board arrows" hidden></div>
            <div class="sf-mode-group" role="group" aria-label="Side to analyze">
              <button type="button" class="sf-mode-btn" data-mode="off" aria-pressed="true">Off</button>
              <button type="button" class="sf-mode-btn" data-mode="white" aria-pressed="false">White</button>
              <button type="button" class="sf-mode-btn" data-mode="black" aria-pressed="false">Black</button>
            </div>
            <section id="sf-settings" aria-label="Search settings" hidden>
              <div class="sf-result">
                <label for="sf-depth-in">Search depth</label>
                <input type="number" id="sf-depth-in" min="1" max="${MAX_DEPTH}" aria-describedby="sf-depth-help">
              </div>
              <p id="sf-depth-help">Measured in half-moves. Higher depth can take longer.</p>
              <label class="sf-setting-toggle"><span>Wait for full depth</span><input type="checkbox" name="finalArrowOnly"></label>
              <label class="sf-setting-toggle"><span>Show board arrows</span><input type="checkbox" name="showArrows"></label>
              <label class="sf-setting-toggle"><span>Show opponent predictions</span><input type="checkbox" name="showOpponentArrows"></label>
              <label class="sf-setting-toggle"><span>Show win estimate</span><input type="checkbox" name="showWinEstimate"></label>
            </section>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(div);
    return div;
  }

  bindHeader() {
    const panel = this.element;
    const header = panel.querySelector("#sf-header");
    const pinBtn = header.querySelector("#sf-pin-btn");

    pinBtn.addEventListener("click", () => {
      const collapsed = panel.classList.toggle("sf-collapsed");
      pinBtn.setAttribute("aria-pressed", String(!collapsed));
    });

    let drag;

    header.addEventListener("mousedown", (e) => {
      if (e.button !== 0 || e.target.closest("button")) return;
      const bounds = panel.getBoundingClientRect();
      // Anchor the pin to the right edge when the panel changes width.
      drag = { right: bounds.right - e.clientX, top: e.clientY - bounds.top };
      header.style.cursor = "grabbing";
    });

    window.addEventListener("mouseup", () => {
      drag = null;
      header.style.cursor = "grab";
    });

    let rafId = null;
    window.addEventListener("mousemove", (e) => {
      if (!drag) return;
      const right = document.documentElement.clientWidth - e.clientX - drag.right;
      const top = e.clientY - drag.top;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        panel.style.right = `${right}px`;
        panel.style.top = `${top}px`;
        rafId = null;
      });
    });
  }

  bindSettings(settings, onSettingsChange) {
    const panel = this.element;
    const toggle = panel.querySelector("#sf-settings-btn");
    const drawer = panel.querySelector("#sf-settings");
    const input = panel.querySelector("#sf-depth-in");

    toggle.addEventListener("click", () => {
      drawer.hidden = !drawer.hidden;
      toggle.setAttribute("aria-expanded", String(!drawer.hidden));
    });
    input.value = settings.depthVal;
    input.addEventListener("change", () => {
      const value = input.valueAsNumber;
      const depth = Number.isInteger(value)
        ? Math.max(Number(input.min), Math.min(Number(input.max), value))
        : settings.depthVal;
      input.value = depth;
      if (depth !== settings.depthVal) {
        settings.depthVal = depth;
        onSettingsChange("depthVal");
      }
    });

    for (const key of TOGGLES) {
      const checkbox = drawer.querySelector(`input[name="${key}"]`);
      checkbox.checked = settings[key];
      checkbox.addEventListener("change", () => {
        settings[key] = checkbox.checked;
        if (key === "showWinEstimate" && this.lastAnalysis) this.renderEvaluation(this.lastAnalysis);
        onSettingsChange(key);
      });
    }

    const modeBtns = panel.querySelectorAll(".sf-mode-btn");
    for (const button of modeBtns) {
      button.addEventListener("click", () => {
        if (settings.mode === button.dataset.mode) return;
        settings.mode = button.dataset.mode;
        for (const option of modeBtns) {
          option.setAttribute("aria-pressed", String(option === button));
        }
        onSettingsChange("mode");
      });
    }
  }

  updateStatus(state) {
    if (this.analysisState === state) return;
    this.analysisState = state;
    clearTimeout(this.activityTimer);
    const display = (next, label) => {
      this.status.dataset.state = next;
      if (this.status.textContent !== label) this.status.textContent = label;
    };
    if (state === "search") {
      if (this.status.dataset.state === "error") display("idle", "");
      this.activityTimer = setTimeout(() => display("search", "Thinking"), ACTIVITY_DELAY);
    } else {
      display(state, state === "ready" ? "Done" : state === "error" ? "Unavailable" : "");
    }
  }

  showAnalysis(analysis) {
    this.updateStatus(analysis.state);
    this.lastAnalysis = analysis;
    this.renderEvaluation(analysis);
  }

  showArrows(arrows) {
    this.arrowKey.hidden = !arrows.length;
    this.arrowKey.replaceChildren(...arrows.map((arrow) => {
      const item = document.createElement("span");
      item.dataset.kind = arrow.kind;
      item.dataset.preview = String(Boolean(arrow.preview));
      item.style.setProperty("--sf-arrow-color", arrow.kind === "own" ? ARROW_COLORS.own : ARROW_COLORS.opponent);
      item.textContent = arrowLabel(arrow);
      if (arrow.kind === "reply") item.title = "Predicted reply if you play the violet move";
      return item;
    }));
  }

  renderEvaluation({ result, evaluation, mode, previous }) {
    const terminal = result?.depth === 0 && result.bestMove === null;
    const { mate } = evaluation ?? {};
    const chance = evaluation ? `${Math.round(evaluation.chance)}%` : "";
    const showWinEstimate = this.settings.showWinEstimate;
    let label = showWinEstimate ? (evaluation?.modeled ? "Win chance" : "Win estimate") : "Evaluation";
    let value = (showWinEstimate ? chance : evaluation?.score) || "—";
    let compact = showWinEstimate ? chance : evaluation?.score;
    if (terminal || mate) {
      label = "Position";
      if (terminal) value = result.score?.type === "mate" ? "Checkmate" : "Stalemate";
      else value = `${mate.winning ? "Mate" : "Mated"} in ${mate.moves}`;
      compact = terminal ? "" : evaluation.score;
    }
    const side = mode === "white" ? "White" : "Black";
    const title = evaluation || terminal
      ? `${side} · ${value}${showWinEstimate && evaluation && !mate && !terminal ? ` (${evaluation.score})` : ""}${previous ? " · Previous position" : ""}`
      : "Choose a side to see its estimated chance of winning";
    this.evalTitle.textContent = label;
    this.evalText.textContent = value;
    this.evalText.title = title;
    this.evalText.setAttribute("aria-label", title);
    this.evalText.dataset.previous = String(Boolean(previous));
    this.evalText.dataset.position = String(Boolean(terminal || mate));
    this.evalMeter.hidden = !showWinEstimate || Boolean(terminal || mate);
    this.evalMeter.style.setProperty("--sf-chance", `${evaluation?.chance ?? 0}%`);
    this.evalMeter.dataset.previous = String(Boolean(previous));
    this.compactEval.textContent = compact ?? "";
    this.compactEval.hidden = !compact;
    this.compactEval.dataset.previous = String(Boolean(previous));
    this.compactEval.title = compact ? title : "";
  }
}
