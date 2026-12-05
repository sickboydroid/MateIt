# MateIt ♟️

MateIt analyzes Chess.com positions using a bundled Stockfish engine. The engine runs locally in the extension and positions stay in your browser.

![Screenshot](screenshots/screenshot.png)

## ⚙️ Installation

Install MateIt in Chrome 116 or later, or a compatible Chromium browser, using Developer Mode.

### Method 1: Pre-packaged
1. [Download the latest release](https://github.com/sickboydroid/MateIt/releases/latest/download/MateIt.zip) of the repository and extract the zip.
2. Open Chrome and type `chrome://extensions` in the address bar.
3. Flip the **Developer mode** switch in the top right corner.
4. Click **Load unpacked**.
5. Select the folder where you saved the extracted files.
6. Open a board on Chess.com. The panel appears when the board loads, including when you open another board without leaving the page.

When updating an unpacked installation, replace the extension files, reload the extension on `chrome://extensions`, and reopen any already-open Chess.com tabs once.

### Method 2: From Source
You can also build from the latest source code by running:
```bash
npm ci
npm run build
```
This will create a `dist` folder containing the extension. Then install the extension as explained above and you are done.

## 🚀 Usage

1. Open the toolbar popup. If you're already on Chess.com, it prompts you to start a bot game or open an analysis board. On other sites it offers an **Open Chess.com** button.
2. Once the board loads, select **White** or **Black** in the overlay. MateIt runs the configured search for your side and a short evaluation for the opponent's turn. Select **Off** to cancel analysis.
3. MateIt searches to depth **15** by default. The **Search settings** icon opens the depth control, which accepts values from **1 to 20**. On your turn the panel can show a candidate move while the search is still running.
4. The win estimate uses the side you selected. MateIt dims the previous estimate until fresh data arrives. Hover over the estimate to see its position score. A positive score favors your side, and `+M3` means your side can force mate in three moves. The win estimate is a heuristic derived from that score.

Use MateIt on analysis boards and against bots. Chess.com prohibits engine assistance during live games against human opponents.

## Development

Run `npm test` for the board, engine, and UI tests, then `npm run build` to package the extension into `dist/`.

- `src/popup/` handles the toolbar popup and reads the active tab using the extension's Chess.com host permission.
- `src/content/chess/` reads the board and position. `src/content/app.js` coordinates searches, and `src/content/ui/panel.js` renders the controls and search status.
- `src/background.js` opens the offscreen document. `src/engine/session.js` keeps a WebAssembly worker warm, streams UCI updates, and waits for canceled searches to finish before starting the latest position. The content script caches completed results for recent positions.

## 👏 Credits

- **Stockfish:** The bundled [Stockfish.js 10.0.2 WebAssembly build](https://www.npmjs.com/package/stockfish.js/v/10.0.2) is distributed under GPLv3. See the [upstream source](https://github.com/lichess-org/stockfish.js/tree/ddugovic) and the [license](public/engine/COPYING.txt).
- **Chess.js:** The library that translates "Knight to f3" into something the engine actually understands.
- **Me:** For building this thing.
- **You:** For actually reading and using it.
