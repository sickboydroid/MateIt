export class LocalEngineService {
  async connect() {
    if (this.port) return this.port;
    if (this.opening) return this.opening;

    this.opening = (async () => {
      const response = await chrome.runtime.sendMessage({ type: "mateit-open-engine" });
      if (!response?.ready) throw new Error(response?.error || "Could not open Stockfish");

      const port = chrome.runtime.connect({ name: "mateit-engine" });
      this.port = port;
      port.onMessage.addListener(({ id, type, error, result }) => {
        if (this.port !== port || this.job?.id !== id) return;
        const job = this.job;
        if (type === "progress") {
          job.onProgress?.(result);
          return;
        }
        this.job = null;
        if (error) job.reject(new Error(error));
        else job.resolve(result);
      });
      port.onDisconnect.addListener(() => {
        const message = chrome.runtime.lastError?.message;
        if (port !== this.port) return;
        this.port = null;
        this.job?.reject(new Error(message || "Stockfish disconnected"));
        this.job = null;
      });
      return port;
    })();

    try {
      return await this.opening;
    } finally {
      this.opening = null;
    }
  }

  async warm() {
    try {
      const port = await this.connect();
      if (!this.job) port.postMessage({ type: "warm" });
    } catch {
      // The first actual search will retry and report a failure if needed.
    }
  }

  cancel() {
    const job = this.job;
    if (!job) return;
    this.job = null;
    job.resolve(null);
    try {
      this.port?.postMessage({ type: "cancel", id: job.id });
    } catch {
      this.port = null;
    }
  }

  getBestMove(id, limit, fen, onProgress) {
    this.cancel();
    return new Promise((resolve, reject) => {
      const job = { id, resolve, reject, onProgress };
      this.job = job;
      this.connect().then((port) => {
        if (this.job === job) port.postMessage({ type: "search", id, limit, fen });
      }).catch((error) => {
        if (this.job === job) {
          this.job = null;
          reject(error);
        }
      });
    });
  }
}
