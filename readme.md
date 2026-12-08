# MateIt ♟️

MateIt analyzes Chess.com positions using a bundled Stockfish engine. The engine runs locally in the extension and positions stay in your browser.

![MateIt’s orange arrows guide White from mate in three to checkmate against a Chess.com bot](screenshots/demo.gif)

*From mate in three to `Nb7#` against a Chess.com bot.*

## ⚙️ Installation

[**Get MateIt for Microsoft Edge**](https://microsoftedge.microsoft.com/addons/detail/mateit/ikcdmnlocfnlkjppbbgdkmncbipbpicn)

### Install from GitHub

1. [Download MateIt.zip](https://github.com/sickboydroid/MateIt/releases/latest/download/MateIt.zip) and extract it.
2. Open your browser’s extensions page and turn on **Developer mode**.

   | Browser | Extensions page |
   | --- | --- |
   | Chrome | `chrome://extensions` |
   | Brave | `brave://extensions` |
   | Microsoft Edge | `edge://extensions` |

3. Click **Load unpacked** and choose the extracted folder containing `manifest.json`. Open a Chess.com analysis board or bot game to see the panel.

For updates, extract the new files over the existing folder, click **Reload** on the MateIt extension card, and refresh any open Chess.com tabs.

### Build from source

Run the following commands, then select `dist/` in **Load unpacked**.

```bash
npm ci
npm run build
```

## 🚀 Usage

1. Open the toolbar popup. If you're already on Chess.com, it prompts you to start a bot game or open an analysis board. On other sites it offers an **Open Chess.com** button.
2. Once the board loads, select **White** or **Black** in the overlay. In Depth mode, MateIt runs the configured search for your side and a short evaluation on the opponent's turn. Select **Off** to cancel analysis.
3. The panel shows your side’s win estimate and engine score, including forced mates such as **+M6**.
4. Open **Settings** to choose **Depth** or **Timer**. Depth is the default. Timer gives Stockfish the entered thinking time in milliseconds each turn. Move hints appear when the timer ends, or as soon as Stockfish has a suggestion if you turn on **Show moves early**. MateIt saves your preferences locally.

MateIt can follow a board in Focus Mode when Chess.com hides the move list. If you load a focused board midgame, castling rights depend on having the move history.

Use MateIt on analysis boards and against bots. Chess.com prohibits engine assistance during live games against human opponents.

## Development

Run `npm test` for the board, engine, and UI tests, then `npm run build` to package the extension into `dist/`.

- `src/popup/` handles the toolbar popup and reads the active tab using the extension's Chess.com host permission.
- `src/content/chess/` reads the board and position. `src/content/app.js` coordinates searches, `src/content/ui/panel.js` renders the controls and evaluation, and `src/content/utils/visuals.js` draws the board arrow.
- `src/background.js` opens the offscreen document. `src/engine/session.js` keeps a WebAssembly worker warm, streams UCI updates, and waits for canceled searches to finish before starting the latest position. The content script caches completed results for recent positions.

## Community

- [Contributing guide](CONTRIBUTING.md) and [Code of Conduct](CODE_OF_CONDUCT.md)
- [Security policy](SECURITY.md) and [Accessibility statement](ACCESSIBILITY.md)
- MateIt's original code uses the [ISC license](LICENSE). The bundled Stockfish engine uses the [GNU GPL v3](public/engine/COPYING.txt).

## 👏 Credits

- **Stockfish:** The bundled [Stockfish.js 10.0.2 WebAssembly build](https://www.npmjs.com/package/stockfish.js/v/10.0.2) is distributed under GPLv3. See the [upstream source](https://github.com/lichess-org/stockfish.js/tree/ddugovic) and the [license](public/engine/COPYING.txt).
- **Chess.js:** The library that translates "Knight to f3" into something the engine actually understands.
- **Me:** For building this thing.
- **You:** For actually reading and using it.
