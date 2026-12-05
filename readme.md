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
2. Once the board loads, select **WHITE** or **BLACK** in the overlay. MateIt searches on that side's turn. Select **OFF** to cancel analysis.
3. Search at the default depth of **11**, enter another depth, or switch to a time limit in milliseconds. The panel shows **Thinking…** until Stockfish returns a result.
4. The arrow marks the best move. A positive evaluation favors the side to move, and a negative one favors its opponent. `+M3` means the side to move can force mate in three moves.

Use MateIt on analysis boards and against bots. Chess.com prohibits engine assistance during live games against human opponents.

## Development

Run `npm test` for the board, engine, and UI tests, then `npm run build` to package the extension into `dist/`.

- `src/popup/` handles the toolbar popup and reads the active tab using the extension's Chess.com host permission.
- `src/content/chess/` reads the board and position. `src/content/app.js` coordinates searches, and `src/content/ui/panel.js` renders the controls and search status.
- `src/background.js` opens the offscreen document. `src/engine/offscreen.js` runs Stockfish in a worker and returns results to the content script.

## 👏 Credits

- **Stockfish:** The engine doing all the heavy lifting. Distributed under GPLv3.
- **Chess.js:** The library that translates "Knight to f3" into something the engine actually understands.
- **Me:** For building this thing.
- **You:** For actually reading and using it.
