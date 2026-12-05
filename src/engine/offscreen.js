import { StockfishSession } from "./session.js";

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "mateit-engine" || !port.sender.tab) return;
  const session = new StockfishSession(port, () => new Worker(chrome.runtime.getURL("engine/stockfish.wasm.js")));
  port.onMessage.addListener((message) => session.receive(message));
  port.onDisconnect.addListener(() => session.close());
});
