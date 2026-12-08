import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Chess, DEFAULT_POSITION } from "chess.js";
import { JSDOM } from "jsdom";
import { AnalysisApp } from "../src/content/app.js";
import { summarizeEvaluation } from "../src/content/chess/evaluation.js";
import { loadSettings, saveSettings } from "../src/content/services/settings.js";

const flush = () => new Promise((resolve) => setImmediate(resolve));

test("streams and caches estimates on both turns without clearing the previous estimate", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { window } = new JSDOM();
  t.after(() => window.close());
  const { document } = window;
  Object.assign(globalThis, { window, document, MutationObserver: window.MutationObserver });
  const app = new AnalysisApp();
  const board = document.createElement("div");
  document.body.append(board);
  app.view = { board, fen: DEFAULT_POSITION, flipped: false };

  const jobs = [];
  t.mock.method(app.engine, "getBestMove", (_id, limit, fen, update) => {
    const job = Promise.withResolvers();
    jobs.push({ ...job, limit, update });
    return job.promise;
  });

  const status = document.querySelector("#sf-status");
  const chance = document.querySelector("#sf-eval-text");
  const score = document.querySelector("#sf-eval-score");
  const move = document.querySelector("#sf-move");
  const moveText = document.querySelector("#sf-move-text");
  const depth = document.querySelector("#sf-depth-in");
  const toggle = document.querySelector("#sf-settings-btn");
  const drawer = document.querySelector("#sf-settings");
  const meter = document.querySelector("#sf-eval-meter");
  const arrowVisible = () => Boolean(board.querySelector("#sf-svg-layer"));
  const arrow = (kind) => board.querySelector(`[data-kind="${kind}"] .sf-arrow-line`);
  const shimmer = () => board.querySelector("#sf-arrow-search animate");
  const choose = (mode) => document.querySelector(`[data-mode="${mode}"]`).click();
  assert.equal(document.querySelector("#sf-arrow-key"), null);
  assert.equal(status.dataset.state, "idle");
  assert.equal(chance.textContent, "—");
  const info = (bestMove, value, depth) => ({ bestMove, score: { type: "cp", value }, depth, elapsed: 22 });

  choose("white");
  assert.equal(depth.value, "20");
  assert.equal(drawer.hidden, true);
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  assert.deepEqual(jobs[0].limit, { type: "depth", value: 20 });
  assert.equal(app.analysisState, "search");
  assert.equal(status.textContent, "");
  assert.equal(meter.dataset.searching, "true");
  jobs[0].update(info("d2d4", 100, 9));
  assert.equal(chance.textContent, "60%");
  assert.equal(score.textContent, "+1.00");
  assert.equal(score.hidden, false);
  assert.equal(arrowVisible(), false);
  jobs[0].update(info("d2d4", 100, 10));
  assert.equal(arrowVisible(), true);
  assert.equal(arrow("own").getAttribute("stroke-dasharray"), null);
  assert.equal(arrow("own").parentElement.dataset.preview, "true");
  assert.match(arrow("own").getAttribute("stroke"), /^url\(#sf-arrow-search\)/);
  assert.equal(shimmer().getAttribute("dur"), "1s");
  const previewOpacity = Number(arrow("own").parentElement.getAttribute("opacity"));
  jobs[0].update(info("e2e4", 100, 11));
  jobs[0].update(info("e2e4", 100, 11));
  assert.equal(app.bestMove, "d2d4");
  jobs[0].update(info("e2e4", 100, 12));
  assert.equal(app.bestMove, "e2e4");
  t.mock.timers.tick(179);
  assert.equal(status.textContent, "");
  t.mock.timers.tick(1);
  assert.equal(status.textContent, "Analyzing position");
  assert.equal(meter.dataset.searching, "true");

  toggle.click();
  assert.equal(drawer.hidden, false);
  assert.equal(toggle.getAttribute("aria-expanded"), "true");
  depth.value = "25";
  depth.dispatchEvent(new window.Event("change"));
  assert.equal(depth.value, "20");
  assert.equal(jobs.length, 1);
  depth.value = "18";
  depth.dispatchEvent(new window.Event("change"));
  toggle.click();
  assert.equal(drawer.hidden, true);
  jobs[0].update(info("d2d4", 400, 9));
  jobs[0].resolve(info("d2d4", 400, 11));
  await flush();
  assert.equal(status.dataset.state, "search");
  assert.equal(chance.textContent, "60%");
  assert.deepEqual(jobs[1].limit, { type: "depth", value: 18 });
  assert.equal(status.textContent, "Analyzing position");

  const wait = drawer.querySelector('[name="finalArrowOnly"]');
  const showArrows = drawer.querySelector('[name="showArrows"]');
  const showOpponent = drawer.querySelector('[name="showOpponentMoves"]');
  const showMoveText = drawer.querySelector('[name="showMoveText"]');
  const animate = drawer.querySelector('[name="animateSearch"]');
  const estimate = drawer.querySelector('[name="showWinEstimate"]');
  assert.equal(showOpponent.checked, false);
  assert.equal(showMoveText.checked, false);
  jobs[1].update(info("d2d4", 200, 9));
  animate.click();
  assert.ok(arrow("own"));
  assert.equal(shimmer(), null);
  animate.click();
  assert.ok(shimmer());
  window.matchMedia = () => ({ matches: true });
  app.draw();
  assert.equal(shimmer(), null);
  delete window.matchMedia;
  wait.click();
  jobs[1].update(info("d2d4", 200, 9));
  assert.equal(arrowVisible(), false);

  jobs[1].resolve(info("e2e4", 200, 12));
  await flush();
  assert.equal(status.dataset.state, "ready");
  assert.equal(chance.textContent, "69%");
  assert.equal(status.textContent, "");
  assert.equal(meter.dataset.searching, "false");
  assert.equal(arrowVisible(), true);
  assert.equal(app.bestMove, "e2e4");
  assert.equal(arrow("own").getAttribute("stroke-dasharray"), null);
  assert.equal(arrow("own").parentElement.dataset.preview, "false");
  assert.equal(shimmer(), null);
  const finalColor = arrow("own").getAttribute("stroke");
  const finalOpacity = Number(arrow("own").parentElement.getAttribute("opacity"));
  assert.ok(finalOpacity > previewOpacity);
  assert.equal(board.querySelectorAll(".sf-arrow-line").length, 1);
  showOpponent.click();
  assert.ok(arrow("own"));
  assert.equal(board.querySelectorAll(".sf-arrow-line").length, 1);
  showOpponent.click();
  assert.equal(move.hidden, true);
  showMoveText.click();
  assert.equal(move.hidden, false);
  assert.equal(moveText.textContent, "e4");
  showArrows.click();
  assert.equal(arrowVisible(), false);
  assert.equal(moveText.textContent, "e4");
  showArrows.click();
  assert.equal(arrowVisible(), true);
  estimate.click();
  assert.equal(chance.textContent, "+2.00");
  assert.equal(score.hidden, true);
  estimate.click();
  assert.equal(chance.textContent, "69%");
  assert.equal(jobs.length, 2);

  const game = new Chess();
  app.view.fen = game.move("e4").after;
  const opponent = app.process();
  assert.equal(arrowVisible(), false);
  assert.equal(chance.textContent, "69%");
  assert.match(chance.title, /Previous position/);
  assert.equal(chance.dataset.previous, "true");
  assert.deepEqual(jobs[2].limit, { type: "depth", value: 8, movetime: 120 });
  jobs[2].update(info("e7e5", 80, 1));
  assert.equal(chance.textContent, "42%");
  assert.equal(chance.dataset.previous, "false");
  assert.doesNotMatch(chance.title, /Previous position/);
  assert.equal(document.querySelector("#sf-compact-eval").textContent, "42%");
  assert.equal(board.querySelector("#sf-svg-layer"), null);
  wait.click();
  assert.equal(arrowVisible(), false);
  assert.equal(move.hidden, true);
  showOpponent.click();
  assert.ok(arrow("opponent"));
  assert.equal(arrow("opponent").parentElement.dataset.preview, "true");
  assert.equal(arrow("opponent").getAttribute("stroke-dasharray"), "0.001 0.18");
  assert.ok(shimmer());
  assert.equal(arrow("own"), null);
  assert.equal(moveText.textContent, "e5");
  jobs[2].resolve(info("e7e5", 80, 8));
  await opponent;
  t.mock.timers.tick(180);
  assert.equal(status.textContent, "");
  assert.equal(arrow("opponent").parentElement.dataset.preview, "false");
  assert.equal(shimmer(), null);
  assert.equal(arrow("opponent").getAttribute("stroke-dasharray"), "0.001 0.18");
  assert.notEqual(arrow("opponent").getAttribute("stroke"), finalColor);
  assert.ok(Number(arrow("opponent").parentElement.getAttribute("opacity")) < finalOpacity);
  assert.match(board.querySelector("#sf-svg-layer").getAttribute("aria-label"), /Opponent prediction/);
  assert.equal(board.querySelectorAll(".sf-arrow-line").length, 1);
  showOpponent.click();
  assert.equal(arrowVisible(), false);
  assert.equal(move.hidden, true);
  showOpponent.click();
  app.view.flipped = true;
  app.draw();
  assert.equal(arrow("opponent").getAttribute("y1"), "6.5");

  app.view.fen = DEFAULT_POSITION;
  await app.process();
  assert.equal(jobs.length, 3);
  assert.equal(chance.textContent, "69%");
  assert.equal(app.bestMove, "e2e4");
  assert.equal(arrowVisible(), true);

  app.view.fen = game.move("e5").after;
  const canceled = app.process();
  choose("off");
  jobs[3].resolve(info("g1f3", 60, 11));
  await canceled;
  assert.equal(status.dataset.state, "idle");
  assert.equal(chance.textContent, "—");
  assert.equal(arrowVisible(), false);

  t.mock.method(console, "warn", () => {});
  choose("white");
  jobs[4].reject(new Error("Worker failed"));
  await flush();
  assert.equal(status.dataset.state, "error");
  assert.equal(status.textContent, "Analysis unavailable");

  const mateResult = { depth: 12, bestMove: "e2e4", score: { type: "mate", value: 6 } };
  app.ui.showAnalysis({ state: "ready", result: mateResult, evaluation: summarizeEvaluation(mateResult, "w", "w"), mode: "white" });
  assert.equal(chance.textContent, "Mate in 6");
  assert.equal(score.textContent, "+M6");
  assert.equal(score.hidden, false);
  assert.equal(document.querySelector("#sf-compact-eval").textContent, "+M6");
  assert.equal(document.querySelector("#sf-best-text"), null);
});

test("timer controls gate both move hints and ignore results from a previous position", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { window } = new JSDOM();
  t.after(() => window.close());
  const { document } = window;
  Object.assign(globalThis, { window, document, MutationObserver: window.MutationObserver });
  const app = new AnalysisApp({ showMoveText: true, showOpponentMoves: true, finalArrowOnly: true });
  const board = document.createElement("div");
  document.body.append(board);
  app.view = { board, fen: DEFAULT_POSITION, flipped: false };

  const jobs = [];
  t.mock.method(app.engine, "getBestMove", (_id, limit, _fen, update) => {
    const job = Promise.withResolvers();
    jobs.push({ ...job, limit, update });
    return job.promise;
  });
  const find = (selector) => document.querySelector(selector);
  const moveText = () => find("#sf-move-text").textContent;
  const arrow = () => Boolean(board.querySelector("#sf-svg-layer"));
  const info = (bestMove) => ({ depth: 1, elapsed: 10, bestMove, score: { type: "cp", value: 20 } });

  assert.equal(find('[value="depth"]').checked, true);
  assert.equal(find("#sf-time-options").hidden, true);
  find("#sf-settings-btn").click();
  find('[value="time"]').click();
  assert.equal(find("#sf-depth-options").hidden, true);
  assert.equal(find("#sf-time-options").hidden, false);
  const time = find("#sf-time-in");
  assert.equal(time.value, "2000");
  time.value = "60001";
  time.dispatchEvent(new window.Event("change"));
  assert.equal(time.value, "60000");
  time.value = "500";
  time.dispatchEvent(new window.Event("change"));

  find('[data-mode="white"]').click();
  assert.deepEqual(jobs[0].limit, { type: "time", value: 500 });
  jobs[0].update(info("d2d4"));
  assert.equal(arrow(), false);
  assert.equal(moveText(), "");
  jobs[0].resolve(info("e2e4"));
  await flush();
  t.mock.timers.tick(499);
  assert.equal(arrow(), false);
  assert.equal(moveText(), "");
  t.mock.timers.tick(1);
  assert.equal(arrow(), true);
  assert.equal(moveText(), "e4");

  const early = find('[name="allowEarlyMove"]');
  early.click();
  assert.deepEqual(jobs[1].limit, { type: "time", value: 500 });
  jobs[1].update(info("d2d4"));
  assert.equal(arrow(), true);
  assert.equal(moveText(), "d4");
  jobs[1].resolve(info("e2e4"));
  await flush();
  assert.equal(moveText(), "e4");

  early.click();
  jobs[2].resolve(info("d2d4"));
  await flush();
  t.mock.timers.tick(100);
  app.view.fen = new Chess().move("e4").after;
  const opponent = app.process();
  assert.deepEqual(jobs[3].limit, { type: "time", value: 500 });
  jobs[3].update(info("e7e5"));
  t.mock.timers.tick(400);
  assert.equal(arrow(), false);
  assert.equal(moveText(), "");
  t.mock.timers.tick(100);
  assert.equal(moveText(), "e5");
  jobs[3].resolve(info("c7c5"));
  await opponent;
  assert.equal(moveText(), "c5");
});

test("saved settings retain preferences and make opponent suggestions opt-in after upgrading", async () => {
  let saved = { mateitAnalysisSettings: { showOpponentArrows: true } };
  globalThis.chrome = { storage: { local: {
    async get() { return saved; },
    async set(value) { saved = value; },
  } } };
  const upgraded = await loadSettings();
  assert.equal(upgraded.showOpponentMoves, false);
  assert.equal(upgraded.limitType, "depth");
  assert.equal(upgraded.allowEarlyMove, false);
  await saveSettings({
    mode: "white", limitType: "time", depthVal: 30, timeVal: 500, allowEarlyMove: true,
    finalArrowOnly: true, showArrows: false,
    showOpponentMoves: true, showMoveText: true, showWinEstimate: true, animateSearch: false,
  });
  assert.deepEqual(await loadSettings(), {
    limitType: "time", depthVal: 20, timeVal: 500, allowEarlyMove: true,
    finalArrowOnly: true, showArrows: false,
    showOpponentMoves: true, showMoveText: true, showWinEstimate: true, animateSearch: false,
  });
});

test("converts model odds and mate scores to the selected side's perspective", () => {
  const result = { score: { type: "cp", value: 155 }, wdl: [710, 260, 30] };
  assert.deepEqual(summarizeEvaluation(result, "b", "w"), { score: "-1.55", chance: 3, modeled: true });
  const mate = { score: { type: "mate", value: 0 } };
  assert.equal(summarizeEvaluation(mate, "b", "b").chance, 0);
  assert.equal(summarizeEvaluation(mate, "b", "w").chance, 100);
  assert.equal(summarizeEvaluation({ score: { type: "mate", value: 6 } }, "b", "w").score, "−M6");
});

test("the toolbar popup offers Chess.com only when the active tab is elsewhere", async () => {
  const html = readFileSync(new URL("../src/popup/popup.html", import.meta.url), "utf8");
  for (const [url, onChess] of [
    ["https://chess.com/", true],
    ["https://www.chess.com/analysis", true],
    ["https://chess.com.example.org/", false],
    [undefined, false],
  ]) {
    const { window } = new JSDOM(html);
    globalThis.document = window.document;
    globalThis.chrome = { tabs: { query: async () => [{ url }] } };
    try {
      await import(`../src/popup/popup.js?${encodeURIComponent(url)}`);
      await flush();
      assert.equal(document.querySelector("#open-chess").hidden, onChess, url);
      assert.equal(document.querySelector("h1 img").getAttribute("src"), "/assets/icon.png");
      assert.match(document.querySelector("#guidance").textContent.trim(),
        onChess ? /^Start a game/ : /^Open Chess\.com/, url);
    } finally {
      window.close();
    }
  }
});
