# Bengkel

Build a workspace for a semester, a startup launch or a small shop. Start with an example, move the widgets you need to the top, and organise projects into pages and subpages. Your work stays in your browser by default.

**[Download Bengkel](https://github.com/enonforetsam/bengkel/raw/refs/heads/main/Bengkel.html)** · [Workshop guide](docs/workshop-guide.md) · [Download all source files](https://github.com/enonforetsam/bengkel/archive/refs/heads/main.zip) · [MIT license](LICENSE)

![Bengkel homepage with the student, startup founder and small business owner demos](docs/overview.png)

## Run it offline

1. Download **Bengkel.html**, save it and open it in a modern browser.
2. Select **Template packs** to try one of eight workspaces, or start with a blank workspace.
3. In **Edit layout**, add or resize a widget. Hover over a sidebar page and use **+** for a subpage or **…** to rename, duplicate, move or delete. Drag a page onto another to nest it. Click its icon to choose from 216 designs.

The single file includes the editor, templates, widgets, themes and icons. No server, installation or sign-in is required. For a stable address across upgrades, run the full site locally.

## Run the full site

Use Node.js 22 or newer. With Git installed, run the following commands. You can also extract the source ZIP and run `npm start` in its top-level folder.

```sh
git clone https://github.com/enonforetsam/bengkel.git
cd bengkel
npm start
```

If you cloned the workspace before the repository moved, run this from your existing workshop checkout to update its Git remote.

```sh
git remote set-url origin https://github.com/enonforetsam/bengkel.git
```

Open [127.0.0.1:4173](http://127.0.0.1:4173/). No package installation, cloud account or API key is needed. Restart the command after changing source files.

| Try | What to do |
| --- | --- |
| [Interactive demo](http://127.0.0.1:4173/#demo) | On desktop, switch between Student, Startup founder and Small business owner. Open a card or drag an idea into a column. Reload to reset the demo. |
| [Workshop](http://127.0.0.1:4173/workshop/#centre-student) | Make a subpage under Assignments and add a note. Switch views or customise the layout. |
| [Kit gallery](http://127.0.0.1:4173/marketplace/) | Remix a starter and export a kit file to share. Drafts stay in this browser. |
| [Emoji gallery](http://127.0.0.1:4173/emojis/) | Compare Professional, Fun, Pixel and Plain. Download an icon or a pack. |

### Host your own copy

Run `npm run build` and serve the contents of `site/dist/` at the root of an HTTPS static site. The built site works independently. Links to GitHub and the [classic planner](https://github.com/enonforetsam/bengkel-browser) open separate services. Shared publishing, cloud sync and private agent services are outside this edition.

### Keep your work

Use **Data & kits** to download a private backup before switching browsers, ports or devices, moving a downloaded HTML file or clearing site data. Local files and web addresses can have separate browser storage. Import the backup at the new address. A kit file contains a layout and shortcut text, so review the draft text before you share it.

If you previously used the combined Bengkel Browser release at `http://127.0.0.1:4173/workshop/`, use the same browser profile, address and port to reopen it in Bengkel. The workshop keeps its existing storage keys. The classic planner has its own data and backup format.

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
