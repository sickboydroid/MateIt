# Contributing to MateIt

Check the [open issues](https://github.com/sickboydroid/MateIt/issues) before filing a report. For a significant change, open an issue to discuss the problem and proposed approach before starting work. Keep discussions in line with the [Code of Conduct](CODE_OF_CONDUCT.md).

## Set up the extension

Clone the repository and use Node.js 24, which matches the release workflow.

```sh
npm ci
npm test
npm run build
```

Open your browser's extensions page, enable developer mode, and load `dist/` as an unpacked extension. After rebuilding, reload MateIt on the extensions page and refresh the Chess.com tab. Use a Chess.com analysis board or bot game for manual checks.

## Submit a pull request

- Keep the change focused and link the related issue if there is one.
- Describe what behavior changed and how you verified it. For browser-specific behavior, include the browser and version.
- For UI changes, include a screenshot when useful and check the affected controls with the keyboard.

See the [security policy](SECURITY.md) for private vulnerability reporting and the [accessibility statement](ACCESSIBILITY.md) for reporting barriers.
