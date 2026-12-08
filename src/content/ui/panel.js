import { MAX_DEPTH, MAX_SEARCH_TIME } from "../config.js";

const ACTIVITY_DELAY = 180;
const TOGGLES = [
  ["finalArrowOnly", "Show only the final move", "Hide suggestions until Stockfish reaches the chosen depth."],
  ["allowEarlyMove", "Show moves early", "Show Stockfish’s best move so far while it keeps thinking. Turn this off to wait for the timer."],
  ["showArrows", "Board arrows", "Draw suggested moves on the board."],
  ["showMoveText", "Moves as text", "Show the suggested move in the panel, for example Nf3."],
  ["showOpponentMoves", "Opponent suggestions", "Show what Stockfish would play on the other side’s turn."],
  ["showWinEstimate", "Win estimate", "Show a percentage for your side. Turn this off to see the engine score instead."],
  ["animateSearch", "Animate searches", "Add a moving highlight while Stockfish is thinking."],
];

function toggleMarkup(key) {
  const [, label, help] = TOGGLES.find(([name]) => key === name);
  return `<label class="sf-setting-toggle">
    <span>${label}<span class="sf-setting-help" id="sf-help-${key}">${help}</span></span>
    <input type="checkbox" name="${key}" aria-label="${label}" aria-describedby="sf-help-${key}">
  </label>`;
}

export class AnalysisPanel {
  constructor(settings, onSettingsChange) {
    this.settings = settings;
    this.element = this.render();
    this.element.dataset.animateSearch = String(settings.animateSearch);
    const find = (name) => this.element.querySelector(`#sf-${name}`);
    this.status = find("status");
    this.evalTitle = find("eval-title");
    this.evalScore = find("eval-score");
    this.evalMeter = find("eval-meter");
    this.evalText = find("eval-text");
    this.compactEval = find("compact-eval");
    this.move = find("move");
    this.moveLabel = find("move-label");
    this.moveText = find("move-text");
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
          <button type="button" id="sf-settings-btn" class="sf-icon-btn" aria-label="Settings" aria-expanded="false" aria-controls="sf-settings" title="Settings"></button>
          <button type="button" id="sf-pin-btn" class="sf-icon-btn" aria-label="Keep panel open" aria-pressed="true" title="Keep panel open"></button>
        </div>
      </div>
      <div id="sf-body">
        <div class="sf-body-clip">
          <div id="sf-content">
            <div class="sf-evaluation">
              <div class="sf-result">
                <span id="sf-eval-title" class="sf-label">Win estimate</span>
                <span id="sf-eval-score" class="sf-number sf-label" aria-hidden="true" hidden></span>
              </div>
              <strong id="sf-eval-text" class="sf-number">—</strong>
              <div id="sf-eval-meter" aria-hidden="true"><span></span></div>
              <span id="sf-status" role="status" data-state="idle"></span>
            </div>
            <div id="sf-move" class="sf-result" hidden>
              <span id="sf-move-label" class="sf-label"></span>
              <strong id="sf-move-text" class="sf-number"></strong>
            </div>
            <div class="sf-mode-group" role="group" aria-label="Side to analyze">
              <button type="button" class="sf-mode-btn" data-mode="off" aria-pressed="true">Off</button>
              <button type="button" class="sf-mode-btn" data-mode="white" aria-pressed="false">White</button>
              <button type="button" class="sf-mode-btn" data-mode="black" aria-pressed="false">Black</button>
            </div>
            <section id="sf-settings" aria-label="MateIt settings" hidden>
              <fieldset>
                <legend>Search mode</legend>
                <div class="sf-search-options">
                  <label><input type="radio" name="sf-limit-type" value="depth"><span>Depth</span></label>
                  <label><input type="radio" name="sf-limit-type" value="time"><span>Timer</span></label>
                </div>
                <div id="sf-depth-options">
                  <div class="sf-result">
                    <label for="sf-depth-in">Search depth</label>
                    <input type="number" id="sf-depth-in" class="sf-setting-number" min="1" max="${MAX_DEPTH}" aria-describedby="sf-depth-help">
                  </div>
                  <p id="sf-depth-help" class="sf-setting-help">Higher depth looks further ahead and usually takes longer.</p>
                  ${toggleMarkup("finalArrowOnly")}
                </div>
                <div id="sf-time-options" hidden>
                  <div class="sf-result">
                    <label for="sf-time-in">Thinking time (ms)</label>
                    <input type="number" id="sf-time-in" class="sf-setting-number" min="1" max="${MAX_SEARCH_TIME}" aria-describedby="sf-time-help">
                  </div>
                  <p id="sf-time-help" class="sf-setting-help">Give Stockfish this long to think each turn. 1,000 ms is 1 second.</p>
                  ${toggleMarkup("allowEarlyMove")}
                </div>
              </fieldset>
              <fieldset>
                <legend>Move hints</legend>
                ${toggleMarkup("showArrows")}
                ${toggleMarkup("showMoveText")}
                ${toggleMarkup("showOpponentMoves")}
              </fieldset>
              <fieldset>
                <legend>Display</legend>
                ${toggleMarkup("showWinEstimate")}
                ${toggleMarkup("animateSearch")}
              </fieldset>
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

    toggle.addEventListener("click", () => {
      drawer.hidden = !drawer.hidden;
      toggle.setAttribute("aria-expanded", String(!drawer.hidden));
    });
    const depthOptions = drawer.querySelector("#sf-depth-options");
    const timeOptions = drawer.querySelector("#sf-time-options");
    const showSearchOptions = () => {
      depthOptions.hidden = settings.limitType !== "depth";
      timeOptions.hidden = settings.limitType !== "time";
    };
    showSearchOptions();
    for (const radio of drawer.querySelectorAll('[name="sf-limit-type"]')) {
      radio.checked = radio.value === settings.limitType;
      radio.addEventListener("change", () => {
        settings.limitType = radio.value;
        showSearchOptions();
        onSettingsChange("limitType");
      });
    }
    for (const [id, key] of [["sf-depth-in", "depthVal"], ["sf-time-in", "timeVal"]]) {
      const input = drawer.querySelector(`#${id}`);
      input.value = settings[key];
      input.addEventListener("change", () => {
        const value = input.valueAsNumber;
        const next = Number.isInteger(value)
          ? Math.max(Number(input.min), Math.min(Number(input.max), value))
          : settings[key];
        input.value = next;
        if (next !== settings[key]) {
          settings[key] = next;
          onSettingsChange(key);
        }
      });
    }

    for (const [key] of TOGGLES) {
      const checkbox = drawer.querySelector(`input[name="${key}"]`);
      checkbox.checked = settings[key];
      checkbox.addEventListener("change", () => {
        settings[key] = checkbox.checked;
        if (key === "animateSearch") panel.dataset.animateSearch = String(checkbox.checked);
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
    this.evalMeter.dataset.searching = String(state === "search");
    clearTimeout(this.activityTimer);
    const display = (next, label) => {
      this.status.dataset.state = next;
      if (this.status.textContent !== label) this.status.textContent = label;
    };
    if (state === "search") {
      if (this.status.dataset.state === "error") display("idle", "");
      this.activityTimer = setTimeout(() => display("search", "Analyzing position"), ACTIVITY_DELAY);
    } else {
      display(state, state === "error" ? "Analysis unavailable" : "");
    }
  }

  showAnalysis(analysis) {
    this.updateStatus(analysis.state);
    this.lastAnalysis = analysis;
    this.renderEvaluation(analysis);
  }

  showMove(text, kind) {
    this.move.hidden = !text;
    this.moveLabel.textContent = text ? (kind === "own" ? "Your move" : "Opponent move") : "";
    this.moveText.textContent = text;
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
    const secondaryScore = !terminal && (showWinEstimate || mate) ? evaluation?.score : "";
    this.evalScore.textContent = secondaryScore ?? "";
    this.evalScore.hidden = !secondaryScore;
    this.evalScore.dataset.previous = String(Boolean(previous));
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
