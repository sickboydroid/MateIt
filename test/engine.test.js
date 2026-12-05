import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_POSITION } from "chess.js";
import { LocalEngineService } from "../src/content/services/engine.js";
import { StockfishSession } from "../src/engine/session.js";

function event() {
  let listener;
  return {
    addListener(callback) { listener = callback; },
    emit(value) { listener(value); },
  };
}

function fakeRuntime(open) {
  const messages = [];
  const port = {
    onMessage: event(),
    onDisconnect: event(),
    postMessage(message) { messages.push(message); },
  };
  globalThis.chrome = {
    runtime: {
      sendMessage: open,
      connect: () => port,
    },
  };
  return { messages, port };
}

const limit = { type: "depth", value: 8 };
const result = { bestMove: "e2e4", score: { type: "cp", value: 30 }, depth: 8 };
const flush = () => new Promise((resolve) => setImmediate(resolve));

test("only the latest search is sent if the engine is still opening", async () => {
  const opening = Promise.withResolvers();
  const { messages, port } = fakeRuntime(() => opening.promise);
  const engine = new LocalEngineService();

  const first = engine.getBestMove(1, limit, DEFAULT_POSITION);
  engine.cancel();
  const second = engine.getBestMove(2, limit, DEFAULT_POSITION);
  assert.equal(await first, null);
  opening.resolve({ ready: true });
  await flush();
  assert.deepEqual(messages.map(({ type, id }) => [type, id]), [["search", 2]]);

  port.onMessage.emit({ type: "result", id: 2, result });
  assert.deepEqual(await second, result);
});

test("cancels an active search and discards its late response", async () => {
  const { messages, port } = fakeRuntime(async () => ({ ready: true }));
  const engine = new LocalEngineService();
  const updates = [];

  const first = engine.getBestMove(1, limit, DEFAULT_POSITION, (update) => updates.push(update));
  await flush();
  engine.cancel();
  const second = engine.getBestMove(2, limit, DEFAULT_POSITION, (update) => updates.push(update));
  await flush();
  assert.deepEqual(messages.map(({ type, id }) => [type, id]), [
    ["search", 1],
    ["cancel", 1],
    ["search", 2],
  ]);
  assert.equal(await first, null);
  port.onMessage.emit({ type: "progress", id: 1, result: { bestMove: "d2d4" } });
  port.onMessage.emit({ type: "result", id: 1, result: { bestMove: "d2d4" } });
  port.onMessage.emit({ type: "progress", id: 2, result });
  port.onMessage.emit({ type: "result", id: 2, result });
  assert.deepEqual(await second, result);
  assert.deepEqual(updates, [result]);
});

test("reconnects after the browser closes the engine connection", async () => {
  let connections = 0;
  const { port } = fakeRuntime(async () => {
    connections++;
    return { ready: true };
  });
  const engine = new LocalEngineService();

  const first = engine.getBestMove(1, limit, DEFAULT_POSITION);
  await flush();
  const rejected = assert.rejects(first, /Stockfish disconnected/);
  port.onDisconnect.emit();
  await rejected;

  const second = engine.getBestMove(2, limit, DEFAULT_POSITION);
  await flush();
  const terminal = { bestMove: null, score: { type: "mate", value: 0 }, depth: 0 };
  port.onMessage.emit({ type: "result", id: 2, result: terminal });
  assert.deepEqual(await second, terminal);
  assert.equal(connections, 2);
});

test("a canceled UCI search drains before the warm worker takes the newest position", (t) => {
  const commands = [];
  const messages = [];
  let workers = 0;
  const worker = { postMessage: (line) => commands.push(line), terminate() {} };
  const session = new StockfishSession({ postMessage: (message) => messages.push(message) }, () => {
    workers++;
    return worker;
  });
  t.after(() => session.close());
  const receive = (id) => session.receive({ type: "search", id, limit: { ...limit, movetime: 120 }, fen: DEFAULT_POSITION });
  const emit = (data) => worker.onmessage({ data });

  session.receive({ type: "warm" });
  emit("id name Stockfish 2019-08-15 64 POPCNT Multi-Variant\noption name Contempt type spin default 24\nuciok\nreadyok");
  receive(1);
  emit("info depth 4 score cp 21 time 11 pv c2c4");
  receive(2);
  receive(3);
  assert.deepEqual(commands, ["uci", "setoption name Contempt value 0", "isready", `position fen ${DEFAULT_POSITION}`, "go depth 8 movetime 120", "stop"]);
  emit("info depth 5 score cp 35 time 21 pv c2c4\nbestmove c2c4");
  assert.deepEqual(commands.slice(-2), [`position fen ${DEFAULT_POSITION}`, "go depth 8 movetime 120"]);
  emit("info depth 7 score cp 80 lowerbound pv d2d4\ninfo depth 8 score cp 30 time 41 pv e2e4 e7e5\nbestmove e2e4 ponder c7c5");
  assert.deepEqual(messages.map(({ type, id, result }) => [type, id, result.bestMove]), [
    ["progress", 1, "c2c4"], ["progress", 3, "e2e4"], ["result", 3, "e2e4"],
  ]);
  assert.equal(messages[1].result.reply, "e7e5");
  assert.equal(messages[2].result.reply, "c7c5");
  receive(4);
  emit("info depth 0 score mate 0");
  assert.deepEqual(messages.at(-1), { type: "result", id: 4, result: {
    bestMove: null, reply: null, score: { type: "mate", value: 0 }, depth: 0, elapsed: 0, wdl: null,
  } });
  receive(5);
  emit("info depth 8 score cp 30 pv d2d4 d7d5\nbestmove e2e4");
  assert.equal(messages.at(-1).result.reply, null);
  receive(6);
  emit("info depth 8 score cp 30 pv e2e4 e7e5\nbestmove e2e4");
  assert.equal(messages.at(-1).result.reply, "e7e5");
  assert.equal(workers, 1);
});
