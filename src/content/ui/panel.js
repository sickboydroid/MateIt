const ACTIVITY_DELAY = 180;

export class AnalysisPanel {
  constructor(settings, onSettingsChange) {
    this.element = this.render();
    const find = (name) => this.element.querySelector(`#sf-${name}`);
    this.status = find("status");
    this.moveLabel = find("move-label");
    this.moveText = find("best-text");
    this.evalTitle = find("eval-title");
    this.evalMeter = find("eval-meter");
    this.evalText = find("eval-text");
    this.compactEval = find("compact-eval");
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
          <span id="sf-activity" aria-hidden="true"></span>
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
              <span id="sf-eval-title" class="sf-label">Win estimate</span>
              <strong id="sf-eval-text" class="sf-number">—</strong>
              <div id="sf-eval-meter" aria-hidden="true"><span></span></div>
            </div>
            <div class="sf-result">
              <span id="sf-move-label" class="sf-label">Best move</span>
              <strong id="sf-best-text" class="sf-number">—</strong>
            </div>
            <p id="sf-status" role="status" data-state="idle"></p>
            <div class="sf-mode-group" role="group" aria-label="Side to analyze">
              <button type="button" class="sf-mode-btn" data-mode="off" aria-pressed="true">Off</button>
              <button type="button" class="sf-mode-btn" data-mode="white" aria-pressed="false">White</button>
              <button type="button" class="sf-mode-btn" data-mode="black" aria-pressed="false">Black</button>
            </div>
            <section id="sf-settings" aria-label="Search settings" hidden>
              <div class="sf-result">
                <label for="sf-depth-in">Search depth</label>
                <input type="number" id="sf-depth-in" min="1" max="20" aria-describedby="sf-depth-help">
              </div>
              <p id="sf-depth-help">Measured in half-moves. Higher depth can take longer.</p>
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
        onSettingsChange();
      }
    });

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

  updateStatus(state) {
    if (this.status.dataset.state === state) return;
    clearTimeout(this.activityTimer);
    this.status.dataset.state = state;
    this.status.textContent = state === "error" ? "Analysis unavailable" : "";
    this.element.classList.remove("sf-searching");
    if (state === "search") {
      this.activityTimer = setTimeout(() => {
        this.element.classList.add("sf-searching");
        this.status.textContent = "Analyzing position";
      }, ACTIVITY_DELAY);
    }
  }

  showAnalysis({ state, result, bestMove, evaluation, mode, previous }) {
    this.updateStatus(state);
    const terminal = result?.depth === 0 && result.bestMove === null;
    const promotion = bestMove?.[4]?.toUpperCase();
    const move = bestMove ? `${bestMove.slice(0, 2)} → ${bestMove.slice(2, 4)}${promotion ? `=${promotion}` : ""}` : "—";
    this.moveLabel.textContent = terminal ? "Position" : "Best move";
    this.moveText.textContent = terminal ? (result.score?.type === "mate" ? "Checkmate" : "Stalemate") : move;

    const label = evaluation?.modeled ? "Win chance" : "Win estimate";
    const chance = evaluation ? `${Math.round(evaluation.chance)}%` : "";
    const side = mode === "white" ? "White" : "Black";
    const title = evaluation
      ? `${label} for ${side}: ${chance} (${evaluation.score})${previous ? " · Previous position" : ""}`
      : "Choose a side to see its estimated chance of winning";
    this.evalTitle.textContent = label;
    this.evalText.textContent = chance || "—";
    this.evalText.title = title;
    this.evalText.setAttribute("aria-label", title);
    this.evalText.dataset.previous = String(Boolean(previous));
    this.evalMeter.style.setProperty("--sf-chance", `${evaluation?.chance ?? 0}%`);
    this.evalMeter.dataset.previous = String(Boolean(previous));
    this.compactEval.textContent = chance;
    this.compactEval.hidden = !evaluation;
    this.compactEval.dataset.previous = String(Boolean(previous));
    this.compactEval.title = chance ? title : "";
  }
}
