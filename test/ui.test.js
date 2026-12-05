import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Chess, DEFAULT_POSITION } from "chess.js";
import { JSDOM } from "jsdom";
import { AnalysisApp } from "../src/content/app.js";
import { summarizeEvaluation } from "../src/content/chess/evaluation.js";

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
  const depth = document.querySelector("#sf-depth-in");
  const toggle = document.querySelector("#sf-settings-btn");
  const drawer = document.querySelector("#sf-settings");
  const activityVisible = () => app.ui.element.classList.contains("sf-searching");
  const choose = (mode) => document.querySelector(`[data-mode="${mode}"]`).click();
  assert.equal(status.dataset.state, "idle");
  assert.equal(chance.textContent, "—");
  const info = (bestMove, value, depth) => ({ bestMove, score: { type: "cp", value }, depth, elapsed: 22 });

  choose("white");
  assert.equal(depth.value, "15");
  assert.equal(drawer.hidden, true);
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  assert.deepEqual(jobs[0].limit, { type: "depth", value: 15 });
  assert.equal(status.dataset.state, "search");
  assert.equal(status.textContent, "");
  jobs[0].update(info("d2d4", 100, 5));
  assert.equal(chance.textContent, "60%");
  t.mock.timers.tick(179);
  assert.equal(activityVisible(), false);
  t.mock.timers.tick(1);
  assert.equal(activityVisible(), true);
  assert.equal(status.textContent, "Analyzing position");
  assert.equal(document.querySelector("#sf-best-text").textContent, "d2 → d4");

  toggle.click();
  assert.equal(drawer.hidden, false);
  assert.equal(toggle.getAttribute("aria-expanded"), "true");
  depth.value = "25";
  depth.dispatchEvent(new window.Event("change"));
  assert.equal(depth.value, "20");
  toggle.click();
  assert.equal(drawer.hidden, true);
  jobs[0].update(info("d2d4", 400, 9));
  jobs[0].resolve(info("d2d4", 400, 11));
  await flush();
  assert.equal(status.dataset.state, "search");
  assert.equal(chance.textContent, "60%");
  assert.deepEqual(jobs[1].limit, { type: "depth", value: 20 });
  assert.equal(activityVisible(), true);

  jobs[1].resolve(info("e2e4", 200, 12));
  await flush();
  assert.equal(status.dataset.state, "ready");
  assert.equal(chance.textContent, "69%");
  assert.equal(status.textContent, "");
  assert.equal(activityVisible(), false);

  const game = new Chess();
  app.view.fen = game.move("e4").after;
  const opponent = app.process();
  assert.equal(chance.textContent, "69%");
  assert.match(chance.title, /Previous position/);
  assert.equal(chance.dataset.previous, "true");
  assert.deepEqual(jobs[2].limit, { type: "depth", value: 8, movetime: 120 });
  jobs[2].update(info("e7e5", 80, 5));
  assert.equal(chance.textContent, "42%");
  assert.equal(chance.dataset.previous, "false");
  assert.doesNotMatch(chance.title, /Previous position/);
  assert.equal(document.querySelector("#sf-compact-eval").textContent, "42%");
  assert.equal(document.querySelector("#sf-best-text").textContent, "—");
  assert.equal(board.querySelector("#sf-svg-layer"), null);
  jobs[2].resolve(info("e7e5", 80, 8));
  await opponent;
  t.mock.timers.tick(180);
  assert.equal(status.textContent, "");
  assert.equal(activityVisible(), false);

  app.view.fen = DEFAULT_POSITION;
  await app.process();
  assert.equal(jobs.length, 3);
  assert.equal(chance.textContent, "69%");
  assert.equal(document.querySelector("#sf-best-text").textContent, "e2 → e4");

  app.view.fen = game.move("e5").after;
  const canceled = app.process();
  choose("off");
  jobs[3].resolve(info("g1f3", 60, 11));
  await canceled;
  assert.equal(status.dataset.state, "idle");
  assert.equal(chance.textContent, "—");

  t.mock.method(console, "warn", () => {});
  choose("white");
  jobs[4].reject(new Error("Worker failed"));
  await flush();
  assert.equal(status.dataset.state, "error");
  assert.equal(status.textContent, "Analysis unavailable");
});

test("converts model odds and mate scores to the selected side's perspective", () => {
  const result = { score: { type: "cp", value: 155 }, wdl: [710, 260, 30] };
  assert.deepEqual(summarizeEvaluation(result, "b", "w"), { score: "-1.55", chance: 3, modeled: true });
  const mate = { score: { type: "mate", value: 0 } };
  assert.equal(summarizeEvaluation(mate, "b", "b").chance, 0);
  assert.equal(summarizeEvaluation(mate, "b", "w").chance, 100);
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
      assert.match(document.querySelector("#guidance").textContent.trim(),
        onChess ? /^Start a game/ : /^Open Chess\.com/, url);
    } finally {
      window.close();
    }
  }
});
