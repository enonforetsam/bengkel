# Contributing to Bengkel

[Bengkel](README.md) · [User guide](docs/workshop-guide.md) · [Setup and hosting](docs/setup.md)

To change a widget, edit its source and rebuild the standalone file before testing.

## Workshop source

[Bengkel.html](Bengkel.html) contains the application shell and embedded widget and template sections. Edit the [widgets](docs/widgets), [template packs](docs/template-packs), [theme](web/theme.js) or [emoji archive](docs/emoji-packs/release/Bengkel-Emojis.zip), then use `npm run build:workshop` to refresh the embedded sections. This optional step uses Python 3.9+ and Node.js. The site build copies the saved HTML directly.

The [homepage](site/index.html) and [interactive examples](site/sample.js) run independently of personal workspace data. The [kit gallery](site/marketplace) uses six bundled starters.

## Tests

Run `npm test` to build the site and check its links, local assets and kit files. The optional browser tests use isolated Playwright profiles.

```sh
npm install --no-save --package-lock=false playwright@1.65.2
npx playwright install chromium webkit
npm run test:workshop
npm run test:landing
npm run test:gallery
```

For a bug report, include the browser, steps to reproduce with sample data and what you expected. Keep real projects, credentials and backups out of public issues.

## License

Bengkel code and original artwork are available under the [MIT license](LICENSE). The [homepage](site/index.html) retains the Lucide ISC notice. [Workshop icons](docs/widgets/system.js) include the Phosphor MIT notice. Typefaces retain their SIL Open Font License notices in [web/fonts](web/fonts/).
