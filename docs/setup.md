# Set up Bengkel

[Bengkel](../README.md) · [User guide](workshop-guide.md) · [Contributing](../CONTRIBUTING.md)

## Run it offline

1. [Download Bengkel.html](https://github.com/enonforetsam/bengkel/raw/refs/heads/main/Bengkel.html), save it and open it in a modern browser.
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

Open [127.0.0.1:4173](http://127.0.0.1:4173/). No package installation, cloud account or API key is needed. Restart the command after changing source files.

| Try | What to do |
| --- | --- |
| [Interactive demo](http://127.0.0.1:4173/#demo) | On desktop, try [Student](http://127.0.0.1:4173/?demo=student#demo), [Startup founder](http://127.0.0.1:4173/?demo=entrepreneur#demo) or [Small business owner](http://127.0.0.1:4173/?demo=small#demo). Open a card or drag an idea into a column. Reload to reset the demo. |
| [Workshop](http://127.0.0.1:4173/workshop/#centre-student) | Make a subpage under Assignments and add a note. Switch views or customise the layout. |
| [Kit gallery](http://127.0.0.1:4173/marketplace/) | Remix a starter and export a kit file to share. Drafts stay in this browser. |
| [Emoji gallery](http://127.0.0.1:4173/emojis/) | Compare Professional, Fun, Pixel and Plain. Download an icon or a pack. |

[Preview the homepage](overview.png)

## Host your own copy

Run `npm run build` and serve the contents of `site/dist/` at the root of an HTTPS static site. The built site works independently. Links to GitHub and the [classic planner](https://github.com/enonforetsam/bengkel-browser) open separate services. Shared publishing, cloud sync and private agent services are outside this edition.

## Keep your work

Use **Data & kits → Download backup** to save a private copy before switching browsers, ports or devices, moving a downloaded HTML file or clearing site data. Local files and web addresses can have separate browser storage. Backups can include documents and chat. Keep them private. Use **Restore or add a kit** at the new address. A kit file contains a layout and shortcut text, so review the draft text before you share it.

If you previously used the combined Bengkel Browser release at `http://127.0.0.1:4173/workshop/`, use the same browser profile, address and port to reopen it in Bengkel. The workshop keeps its existing storage keys. The classic planner has its own data and backup format.

## Updating an older clone

Only use this in an existing checkout of the **public workspace**. Verify the project and its history before changing the remote. If in doubt, clone a fresh copy instead.

```sh
git remote set-url origin https://github.com/enonforetsam/bengkel.git
```
