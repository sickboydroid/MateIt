import { parseMove, parseSearchInfo, searchCommand } from "./uci.js";

const STOP_TIMEOUT = 180;

// UCI output has no request ID. Wait for `bestmove` before giving the worker a new position.
export class StockfishSession {
  constructor(port, createWorker) {
    this.port = port;
    this.createWorker = createWorker;
  }

  receive(message) {
    if (message.type === "warm") this.warm();
    if (message.type === "search") {
      this.pending = message;
      this.stopActive();
      this.advance();
    }
    if (message.type === "cancel") {
      if (this.pending?.id === message.id) this.pending = null;
      if (this.active?.id === message.id) this.stopActive();
    }
  }

  warm() {
    if (this.worker) return;
    try {
      const worker = this.createWorker();
      this.worker = worker;
      this.options = new Set();
      this.legacyTerminalOutput = false;
      worker.onmessage = ({ data }) => {
        if (worker !== this.worker || typeof data !== "string") return;
        for (const line of data.split("\n")) this.onLine(line.trim());
      };
      worker.onerror = ({ message }) => {
        if (worker === this.worker) this.fail(message || "Stockfish worker failed");
      };
      this.timer = setTimeout(() => this.fail("Stockfish startup timed out"), 10000);
      worker.postMessage("uci");
    } catch (error) {
      this.fail(error.message);
    }
  }

  advance() {
    if (this.active || !this.pending) return;
    if (!this.ready) {
      this.warm();
      return;
    }

    this.active = this.pending;
    this.pending = null;
    const { fen, limit } = this.active;
    const time = limit.type === "time" ? limit.value : limit.movetime;
    this.timer = setTimeout(() => this.fail("Stockfish search timed out"), time ? time + 5000 : 120000);
    this.worker.postMessage(`position fen ${fen}`);
    this.worker.postMessage(searchCommand(limit));
  }

  stopActive() {
    if (!this.active || this.active.stopping) return;
    this.active.stopping = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.resetWorker();
      this.advance();
    }, STOP_TIMEOUT);
    this.worker.postMessage("stop");
  }

  onLine(line) {
    if (!this.ready) {
      if (line.startsWith("id name Stockfish 2019-08-15 ")) this.legacyTerminalOutput = true;
      const option = line.match(/^option name (.*?) type /)?.[1];
      if (option) this.options.add(option);
      if (line === "uciok") {
        if (this.options.has("UCI_ShowWDL")) this.worker.postMessage("setoption name UCI_ShowWDL value true");
        if (this.options.has("Contempt")) this.worker.postMessage("setoption name Contempt value 0");
        this.worker.postMessage("isready");
      }
      if (line === "readyok") {
        clearTimeout(this.timer);
        this.ready = true;
        this.advance();
      }
      return;
    }

    const job = this.active;
    if (!job) return;
    const done = line.match(/^bestmove\s+(\S+)(?:\s+ponder\s+(\S+))?/);
    if (done) {
      this.finish(parseMove(done[1]), parseMove(done[2]));
      return;
    }

    const result = parseSearchInfo(line);
    // This build emits a depth-zero score without `bestmove` when no legal move exists.
    if (this.legacyTerminalOutput && /^info depth 0 score (?:cp|mate) 0$/.test(line)) {
      job.result = result;
      this.finish(null);
      return;
    }
    if (job.stopping || !result || result.depth < (job.result?.depth ?? 0)) return;
    job.result = result;
    this.port.postMessage({ type: "progress", id: job.id, result });
  }

  finish(bestMove, ponder) {
    const job = this.active;
    clearTimeout(this.timer);
    this.active = null;
    if (!job.stopping) {
      // A reply from the streamed line is relevant only if that line starts with the final move.
      const reply = bestMove ? (ponder || (job.result?.bestMove === bestMove ? job.result.reply : null)) : null;
      const result = { ...job.result, bestMove, reply };
      this.port.postMessage({ type: "result", id: job.id, result });
    }
    this.advance();
  }

  fail(error) {
    const job = this.pending ?? (this.active?.stopping ? null : this.active);
    this.close();
    if (job) this.port.postMessage({ id: job.id, error });
  }

  resetWorker() {
    clearTimeout(this.timer);
    this.worker?.terminate();
    this.worker = null;
    this.ready = false;
    this.active = null;
  }

  close() {
    this.pending = null;
    this.resetWorker();
  }
}
