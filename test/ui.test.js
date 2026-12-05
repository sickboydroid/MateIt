import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DEFAULT_POSITION } from "chess.js";
import { JSDOM } from "jsdom";
import { AnalysisApp } from "../src/content/app.js";

const flush = () => new Promise((resolve) => setImmediate(resolve));

test("only the current analysis controls the thinking indicator", async (t) => {
  const { window } = new JSDOM();
  t.after(() => window.close());
  const { document } = window;
  Object.assign(globalThis, { window, document, MutationObserver: window.MutationObserver });
  const app = new AnalysisApp();
  const board = document.createElement("div");
  app.view = { board, fen: DEFAULT_POSITION, flipped: false };

  const jobs = [];
  t.mock.method(app.engine, "getBestMove", (_id, limit) => {
    const job = Promise.withResolvers();
    jobs.push({ ...job, limit });
    return job.promise;
  });

  const status = document.querySelector("#sf-best-display");
  const message = document.querySelector("#sf-best-text");
  const choose = (mode) => document.querySelector(`[data-mode="${mode}"]`).click();
  choose("black");
  assert.equal(status.dataset.state, "idle");
  assert.equal(jobs.length, 0);

  choose("white");
  assert.equal(document.querySelector("#sf-depth-in").value, "11");
  assert.deepEqual(jobs[0].limit, { type: "depth", value: 11 });
  assert.equal(status.dataset.state, "thinking");
  assert.equal(message.textContent, "Thinking…");

  document.querySelector('input[value="time"]').click();
  jobs[0].resolve({ bestMove: "d2d4", score: "+0.30" });
  await flush();
  assert.equal(status.dataset.state, "thinking");
  assert.deepEqual(jobs[1].limit, { type: "time", value: 2000 });

  jobs[1].resolve({ bestMove: "e2e4", score: "+0.40" });
  await flush();
  assert.equal(status.dataset.state, "result");
  assert.equal(message.textContent, "e2e4");

  choose("white");
  choose("off");
  jobs[2].resolve(null);
  await flush();
  assert.equal(status.dataset.state, "idle");

  t.mock.method(console, "warn", () => {});
  choose("white");
  jobs[3].reject(new Error("Worker failed"));
  await flush();
  assert.equal(status.dataset.state, "error");
  assert.equal(message.textContent, "Engine error");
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
