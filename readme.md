# MateIt ♟️

MateIt analyzes Chess.com positions using a bundled Stockfish engine. The engine runs locally in the extension and positions stay in your browser.

![MateIt on a real Chess.com bot game, with a violet arrow showing White's queen capturing Black's queen on g6](screenshots/screenshot.jpg)

*Queen trade on g6. Royalty checks out two at a time.*

## ⚙️ Installation

1. [Download MateIt.zip](https://github.com/sickboydroid/MateIt/releases/latest/download/MateIt.zip) and extract it.
2. In Chrome 116+ or a compatible Chromium browser, open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the extracted folder containing `manifest.json`. Open a Chess.com board to see the panel.

For updates, extract the new files over the existing folder, click **Reload** on the MateIt extension card, and refresh any open Chess.com tabs.

### Build from source

Run the following commands, then select `dist/` in **Load unpacked**.

```bash
npm ci
npm run build
```

## 🚀 Usage

1. Open the toolbar popup. If you're already on Chess.com, it prompts you to start a bot game or open an analysis board. On other sites it offers an **Open Chess.com** button.
2. Once the board loads, select **White** or **Black** in the overlay. MateIt runs the configured search for your side and a short evaluation for the opponent's turn. Select **Off** to cancel analysis.
3. The default search depth is **20**. On your turn, the first arrow can appear at depth **10**. A new candidate must hold up at two completed depths before it replaces that arrow. The shimmer settles when Stockfish finishes.
4. The panel shows your side’s win estimate or a forced mate such as **Mate in 6**. Hover over the estimate to see the engine’s position score. MateIt dims the previous estimate until fresh data arrives.
5. The board shows one arrow for the side to move. Violet marks your suggestion. Faint amber marks the opponent’s predicted move.
6. The settings icon lets you adjust depth, wait for full depth, hide arrows, or show the engine score. MateIt remembers your preferences locally.

MateIt can follow a board in Focus Mode when Chess.com hides the move list. If you load a focused board midgame, castling rights depend on having the move history.

Use MateIt on analysis boards and against bots. Chess.com prohibits engine assistance during live games against human opponents.

## Development

Run `npm test` for the board, engine, and UI tests, then `npm run build` to package the extension into `dist/`.

- `src/popup/` handles the toolbar popup and reads the active tab using the extension's Chess.com host permission.
- `src/content/chess/` reads the board and position. `src/content/app.js` coordinates searches, `src/content/ui/panel.js` renders the controls and evaluation, and `src/content/utils/visuals.js` draws the board arrow.
- `src/background.js` opens the offscreen document. `src/engine/session.js` keeps a WebAssembly worker warm, streams UCI updates, and waits for canceled searches to finish before starting the latest position. The content script caches completed results for recent positions.

## 👏 Credits

- **Stockfish:** The bundled [Stockfish.js 10.0.2 WebAssembly build](https://www.npmjs.com/package/stockfish.js/v/10.0.2) is distributed under GPLv3. See the [upstream source](https://github.com/lichess-org/stockfish.js/tree/ddugovic) and the [license](public/engine/COPYING.txt).
- **Chess.js:** The library that translates "Knight to f3" into something the engine actually understands.
- **Me:** For building this thing.
- **You:** For actually reading and using it.
