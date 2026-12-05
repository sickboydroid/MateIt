async function isChessTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url) return false;
    const { hostname, protocol } = new URL(tab.url);
    return (protocol === "https:" || protocol === "http:") &&
      (hostname === "chess.com" || hostname.endsWith(".chess.com"));
  } catch {
    return false;
  }
}

async function renderPopup() {
  if (await isChessTab()) return;
  document.querySelector("#guidance").textContent =
    "Open Chess.com to start a game against a bot or open an analysis board.";
  document.querySelector("#open-chess").hidden = false;
}

renderPopup();
