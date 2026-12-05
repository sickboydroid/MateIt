export class AnalysisPanel {
  constructor(settings, onSettingsChange) {
    this.element = this.render(settings);
    this.moveDisplay = this.element.querySelector("#sf-best-display");
    this.moveText = this.moveDisplay.querySelector("#sf-best-text");
    this.evalFill = this.element.querySelector("#sf-eval-fill");
    this.evalText = this.element.querySelector("#sf-eval-text");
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
            <button type="button" id="sf-pin-btn" aria-label="Keep panel open" aria-pressed="true" title="Keep panel open"></button>
        </div>
        <div id="sf-content">
            <div class="sf-section">
                <div class="sf-mode-group">
                    <button type="button" class="sf-mode-btn active-off" data-mode="off" aria-pressed="true">OFF</button>
                    <button type="button" class="sf-mode-btn" data-mode="white" aria-pressed="false">WHITE</button>
                    <button type="button" class="sf-mode-btn" data-mode="black" aria-pressed="false">BLACK</button>
                </div>
            </div>
            <div class="sf-section">
                <div class="sf-row">
                    <label class="sf-limit-wrap">
                        <input type="radio" name="sf-limit-type" value="depth" class="sf-radio" checked>
                        <span class="sf-label">Depth</span>
                    </label>
                    <input type="number" id="sf-depth-in" class="sf-input" aria-label="Search depth" value="${settings.depthVal}" min="1" max="60">
                </div>
                <div class="sf-row">
                    <label class="sf-limit-wrap">
                        <input type="radio" name="sf-limit-type" value="time" class="sf-radio">
                        <span class="sf-label">Time (ms)</span>
                    </label>
                    <input type="number" id="sf-time-in" class="sf-input" aria-label="Search time in milliseconds" value="${settings.timeVal}" min="1" max="60000" step="100" disabled>
                </div>
            </div>
            <hr style="border:0; border-top:1px solid #333; margin:15px 0;">
            <div class="sf-section">
                <div class="sf-row">
                    <span class="sf-label">Best Move</span>
                    <span id="sf-best-display" role="status">
                        <span class="sf-spinner" aria-hidden="true"></span>
                        <span id="sf-best-text">-</span>
                    </span>
                </div>
                <div id="sf-eval-container">
                    <div id="sf-eval-text">0.00</div>
                    <div id="sf-eval-fill"></div>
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
        settings.mode = button.dataset.mode;
        for (const option of modeBtns) {
          const selected = option === button;
          option.classList.toggle("active-off", selected && settings.mode === "off");
          option.classList.toggle("active-on", selected && settings.mode !== "off");
          option.setAttribute("aria-pressed", String(selected));
        }
        onSettingsChange();
      });
    }
  }

  /**
   * @param {"idle"|"thinking"|"result"|"error"} status
   * @param {{ bestMove: string|null, score: string }} [result] Stockfish's UCI move and evaluation.
   */
  showAnalysis(status, result) {
    const labels = {
      idle: "-",
      thinking: "Thinking…",
      result: result?.bestMove || "-",
      error: "Engine error",
    };
    this.moveDisplay.dataset.state = status;
    this.moveText.textContent = labels[status];
    const score = result?.score;

    let percent = 50;
    let displayScore = "0.00";

    if (score && score.includes("M")) {
      percent = score.includes("-") ? 0 : 100;
      displayScore = score;
    } else {
      const val = parseFloat(score || 0);
      displayScore = (val > 0 ? "+" : "") + val.toFixed(2);
      // Map the pawn score to a percentage, centered at 50%.
      percent = (1 / (1 + Math.exp(-0.5 * val))) * 100;
    }

    this.evalText.textContent = displayScore;
    this.evalFill.style.width = `${percent}%`;
  }
}
