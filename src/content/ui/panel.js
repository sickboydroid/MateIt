export class AnalysisPanel {
  constructor(settings, onSettingsChange) {
    this.element = this.render(settings);
    const find = (name) => this.element.querySelector(`#sf-${name}`);
    this.status = find("status");
    this.statusText = find("status-text");
    this.searchDetails = find("search-details");
    this.progress = find("progress");
    this.moveLabel = find("move-label");
    this.moveText = find("best-text");
    this.evalTitle = find("eval-title");
    this.evalMeter = find("eval-meter");
    this.evalText = find("eval-text");
    this.evalDetail = find("eval-detail");
    this.compactEval = find("compact-eval");
    this.score = find("score");
    this.bindHeader();
    this.bindSettings(settings, onSettingsChange);
  }

  render(settings) {
    const div = document.createElement("div");
    div.id = "sf-panel";
    div.hidden = true;
    div.innerHTML = `
      <div id="sf-header">
        <span id="sf-title">MateIt</span>
        <span id="sf-compact-eval" class="sf-number" hidden></span>
        <button type="button" id="sf-pin-btn" aria-label="Keep panel open" aria-pressed="true" title="Keep panel open"></button>
      </div>
      <div id="sf-content">
        <div id="sf-status" data-state="idle">
          <div class="sf-row">
            <span id="sf-status-text" role="status">Choose a side to analyze</span>
            <span id="sf-search-details"></span>
          </div>
          <div id="sf-progress" aria-hidden="true"><span></span></div>
        </div>
        <section class="sf-evaluation" aria-label="Position evaluation">
          <div class="sf-row">
            <span id="sf-eval-title" class="sf-label">Win estimate</span>
            <span id="sf-score" class="sf-number" title="Position evaluation from the selected side’s perspective">—</span>
          </div>
          <div class="sf-row sf-eval-value">
            <strong id="sf-eval-text" class="sf-number">—</strong>
            <span id="sf-eval-detail"></span>
          </div>
          <div id="sf-eval-meter" aria-hidden="true"><span></span></div>
        </section>
        <div class="sf-row sf-best-move">
          <span id="sf-move-label" class="sf-label">Best move</span>
          <strong id="sf-best-text" class="sf-number">—</strong>
        </div>
        <div class="sf-mode-group" role="group" aria-label="Side to analyze">
          <button type="button" class="sf-mode-btn" data-mode="off" aria-pressed="true">Off</button>
          <button type="button" class="sf-mode-btn" data-mode="white" aria-pressed="false">White</button>
          <button type="button" class="sf-mode-btn" data-mode="black" aria-pressed="false">Black</button>
        </div>
        <div class="sf-limits" role="group" aria-label="Search limit">
          <label class="sf-limit-wrap">
            <input type="radio" name="sf-limit-type" value="depth" class="sf-radio" checked>
            <span>Depth</span>
          </label>
          <input type="number" id="sf-depth-in" class="sf-input" aria-label="Search depth" value="${settings.depthVal}" min="1" max="60">
          <label class="sf-limit-wrap">
            <input type="radio" name="sf-limit-type" value="time" class="sf-radio">
            <span>Time (ms)</span>
          </label>
          <input type="number" id="sf-time-in" class="sf-input" aria-label="Search time in milliseconds" value="${settings.timeVal}" min="1" max="60000" step="100" disabled>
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
    const depthIn = panel.querySelector("#sf-depth-in");
    const timeIn = panel.querySelector("#sf-time-in");

    panel
      .querySelectorAll("input")
      .forEach((i) =>
        i.addEventListener("mousedown", (e) => e.stopPropagation())
      );

    panel.querySelectorAll(".sf-radio").forEach((radio) =>
      radio.addEventListener("change", () => {
        settings.limitType = radio.value;
        const isDepth = settings.limitType === "depth";
        depthIn.disabled = !isDepth;
        timeIn.disabled = isDepth;
        onSettingsChange();
      })
    );

    for (const [input, key] of [[depthIn, "depthVal"], [timeIn, "timeVal"]]) {
      input.addEventListener("change", () => {
        const value = input.valueAsNumber;
        if (Number.isInteger(value)) {
          settings[key] = Math.max(Number(input.min), Math.min(Number(input.max), value));
        }
        input.value = settings[key];
        onSettingsChange();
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
        onSettingsChange();
      });
    }
  }

  showAnalysis({ state, ownTurn, limit, result, bestMove, evaluation, mode, previous }) {
    const searching = state === "search";
    const terminal = result?.depth === 0 && result.bestMove === null;
    const ready = terminal ? (result.score?.type === "mate" ? "Checkmate" : "Stalemate") :
      ownTurn ? (bestMove ? "Move ready" : "Position evaluated") : "Opponent to move";
    const labels = {
      idle: "Choose a side to analyze",
      board: "Waiting for the board",
      search: ownTurn ? (result ? "Comparing moves" : "Analyzing position") : "Evaluating opponent’s turn",
      ready,
      error: "Analysis unavailable",
    };
    this.status.dataset.state = state;
    if (this.statusText.textContent !== labels[state]) this.statusText.textContent = labels[state];

    const depth = result?.depth;
    const time = result?.elapsed;
    const fraction = limit?.type === "time" ? time / limit.value : depth / limit?.value;
    this.progress.dataset.started = String(Boolean(searching && depth != null));
    this.progress.style.setProperty("--sf-progress", `${Math.min(fraction || 0, 0.96) * 100}%`);
    this.searchDetails.textContent = depth == null ? "" :
      searching && limit?.type === "depth" && ownTurn ? `Depth ${depth}/${limit.value}` :
      time >= 100 ? `Depth ${depth} · ${(time / 1000).toFixed(1)}s` : `Depth ${depth}`;

    this.moveLabel.textContent = searching && bestMove ? "Candidate move" : "Best move";
    const promotion = bestMove?.[4]?.toUpperCase();
    this.moveText.textContent = bestMove ? `${bestMove.slice(0, 2)} → ${bestMove.slice(2, 4)}${promotion ? `=${promotion}` : ""}` : "—";

    this.evalTitle.textContent = evaluation?.modeled ? "Win chance" : "Win estimate";
    this.evalTitle.title = evaluation?.modeled ? "Stockfish’s estimate for the selected side" :
      "Approximate odds from Stockfish’s score. Draws are not modeled separately.";
    const chance = evaluation ? `${Math.round(evaluation.chance)}%` : "";
    this.evalText.textContent = chance || "—";
    this.score.textContent = evaluation?.score ?? "—";
    this.evalMeter.style.setProperty("--sf-chance", `${evaluation?.chance ?? 0}%`);
    this.evalMeter.dataset.previous = String(Boolean(previous));
    const side = mode === "white" ? "White" : "Black";
    const detail = evaluation ? `${side}${previous ? " · previous position" : ""}` : "";
    this.evalDetail.textContent = detail;
    this.compactEval.textContent = chance;
    this.compactEval.hidden = !evaluation;
    this.compactEval.dataset.previous = String(Boolean(previous));
    this.compactEval.title = chance ? `${this.evalTitle.textContent} · ${detail}` : "";
  }
}
