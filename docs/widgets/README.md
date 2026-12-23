# Bengkel widgets

[Widget library](../widget-library.html) · [Template packs](../template-packs.html) · [Design system](../../DESIGN.md#widget-design) · [Rebuild and test](../template-packs/README.md#rebuild-and-check)

## Widget library

Open **Widget library** beside Template packs or in the workspace sidebar. Browse by category or search by task or module. **Filter & sort** lets you choose an area, change the order or show only tools available to add.

Select a tile to add it to your selection. You can switch categories without losing your picks. **Selected** shows what each tool does and which modules it uses, adds or resumes. Add the tools to the current page or create a workspace from your selection. The separate **Add widget** picker remains available for quick edits.

Choose **3D** for illustrated instruments and textured controls or **Basic** for a clean, flat layout. The switch changes the tiles you haven't selected yet. Pick a colour under each tile. Open **Selected** to change an individual style before adding the widgets.

The style and colour belong to each copy. Open the widget controls and choose **Options → Widget settings** to change either later. These choices stay with the workspace and its backup. Older widgets keep their original appearance until you opt in. Sticky note paper colours and the swatches inside Colour palette remain separate from the widget accent.

The **Focus timer** runs a session of 1 to 720 minutes. Pause, resume or reset it at any time. **Countdown** uses the local calendar to count days until or since a date. **Goal tracker** compares a number with a target. Each copy keeps its own settings.

### Work

The library opens in **Basic**. Choose **Work** to browse 25 everyday tools together. Switching to **3D** keeps your existing picks. Work tools without a 3D illustration keep their flat controls in either frame.

- **Up next** shows the first six open tasks from the current workspace’s active modules. Type a title, choose the due date and press Enter to add a task to the inbox. Use Tomorrow or tick a task to finish it. Undo reverses the latest quick change on that page.
- **Tasks** and custom task lists share the same records with All work and Calendar. Structured records still use their original editors. Older panels can switch to Basic in Widget settings.
- **Follow-ups** keeps a separate list of replies you’re waiting for. Enter a name, what you need and the date to check in. Mark replies done, bring them back from Completed or move a due item to tomorrow. This widget never sends a message.
- **Time log** groups manual entries by project and day. Enter 90 or 1:30 for an hour and a half. Use the week arrows to review another Monday–Sunday period or export that week as CSV. The export includes date, project, minutes and the optional task note. Each copy can hold 500 entries.
- **Quick links** saves web addresses with a title and optional group. Pin frequent destinations and find a link by name, group or domain. A link opens in a new tab when you choose it.
- **Saved replies** stores reusable text in this workspace. Search the title or body and copy a reply with its line breaks intact. Nothing is sent automatically.
- **Expense claims** tracks expenses in RM. Add a description and date, mark claims reimbursed and download the list as CSV.
- **Quote builder** totals quantities and rates in RM. Enter the client and reference, add line items and export a text quote. Each copy holds a separate quote.
- **Meeting notes** keeps a dated record of decisions. Include a next step, owner and due date to add an action to Tasks. Editing a meeting later leaves the task intact.
- **Time blocks** builds a daily plan. Set start and finish times, review the day’s total and mark blocks done. Adjacent blocks are allowed. Overlapping blocks are flagged.

Run `node docs/widgets/test-work-list.cjs` and `node docs/widgets/test-work-tools.cjs` after rebuilding. Also run the `test-desk-*.cjs` suites against the gallery. Set `WK=1` for touch WebKit.

### New widgets

| Widget | Try it |
| --- | --- |
| Habit tracker | Name your habit and tap a day to grow a flower. Tap it again to undo. |
| Colour palette | Pick five colours or shuffle a new set. Select a hex value to copy it. |
| Flashcards | Enter a question and answer, add the card and flip it to study. |
| Bill splitter | Enter an amount in RM and the number of people. Any extra sen are shown separately. |
| World clock | Pick a city. Add a second clock to compare local times side by side. |
| Decision wheel | Fill in two to eight choices, then spin. The chosen option stays visible after a reload. |
| Bookshelf | Add a book and select its spine to move the bookmark. |
| Water tracker | Set a daily target and log glasses. The chart keeps the last seven days in view. |
| Priority matrix | Add tasks to Do, Schedule, Delegate or Drop. Move them as priorities change. |
| Unit converter | Convert length, mass or temperature. Swap units to check the reverse calculation. |
| Mood journal | Select a day, choose a face and optionally add a note. Notes are saved in workspace backups. |
| Type specimen | Set the typeface, size, tracking and weight. Select the CSS to reuse the settings. |

Library thumbnails use built-in examples. They never display personal notes, entries or other workspace content.

`library.js` and `library.css` render the catalogue from the workshop’s widget definitions. The offline builder reads [the illustration and style manifest](editions/index.json). Each pair has two SVGs and a shared stylesheet scoped by `data-edition`. The `objects` list supplies illustrations for tools with their own styles. Module planners use the drawings in `character.js`.

Use a `0 0 256 200` viewBox, the `edition-art` class, SVG IDs prefixed with the widget key and `var(--object-accent,#f04423)` for the adjustable colour. Keep drawings self-contained so they work offline. Run `node docs/widgets/test-library.cjs` after rebuilding the gallery. Use `WK=1` for touch WebKit.

The gallery passes each selection into the installer. `finish.js` validates the style and tone before saving them under `settings[placement].appearance`. Use `basic.js` for flat previews. The 3D clock faces in `instruments.js` and `deskclock.js` share the gallery SVGs and the existing clock updates. When changing those drawings, check their live labels and moving parts too. Run `node docs/widgets/test-finishes.cjs` to cover mixed styles, colours, repeated widgets, editing, reload and restore.

Each module in `tools/` registers its drawing, miniature, settings validator and controls with `widgetTools`. Keep its key in the pack builder’s ordered tool list and in `tools/workshop-kits/catalogue.json`. The host handles save, reload, separate copies and page changes. Calendar tools share one timer that refreshes on minute boundaries and when the page becomes visible. Run `node docs/widgets/test-tools.cjs` against the rebuilt offline files to check the controls and saved content.

The eight starters use the same frame. Each panel answers a different question. Open a linked centre below for the worked example. Create a command centre from the gallery to try the first action on a clean desk.

## Design a widget

1. **Name the decision.** Write the question this widget answers before laying it out. A week needs aligned dates. A proof needs an image and a verdict. A balance needs an amount, its deductions and the source record.
2. **Make the empty state useful.** Offer a specific first action in the place where work will appear. Keep empty dates available. Use examples only in the example workspace. A missing quantity is different from a recorded zero.
3. **Show the evidence.** Give counts a unit, money a currency and progress a denominator. Keep row details close to the decision. Let the person open the original or see the rest of the list. Use a label alongside colour for every status.
4. **Keep the frame predictable.** Never add a coloured stripe along either side. Use a whole-row tint and type weight for selection. Use the shared title, focus button and menu. Put work actions inside the body. Leave rearrangement to Edit layout and keep the keyboard route available.
5. **Handle private material deliberately.** Build share copies from the permitted fields. Leave teacher keys, personal calendar entries, notes and payment data outside learner copies. Make unsaved input explicit. Marking work done alone never confirms a payment.
6. **Check both widths.** A narrow tile on a desktop needs the same care as a phone. Let words wrap, preserve column associations, stack decisions in reading order and keep the primary control visible. Check focus, Escape and restoration after a layout change.

## All notes

**Daily notes** groups Quick captures by local date. Browse days freely. Write opens a normal editable page for that date and reuses it even if you rename it. **Recent notes** opens original pages, ordered by the latest edit or capture. Older pages without timestamps follow dated entries. Both widgets update when a capture is saved. New captures and daily pages stay in the sidebar and All notes without filling the command centre with shortcuts.

**Turn into task** uses a line from a page or capture, with an editable title and date. The inbox item links back to the original page. **Read later** lives inside Quick links. Queue a link as you save it, then mark it read. It stays in All with its pin intact.

**Quick capture** saves a normal note. The first nonempty line supplies the title. Open it from the sidebar or use Cmd/Ctrl+Shift+O. Cmd/Ctrl+Enter saves it. The Work widget keeps a separate draft per copy. **Universal search** opens from the sidebar, the Work widget or Cmd/Ctrl+K. It looks in the active workspace and opens original sources. Large database tables retain their own search.

`notebook.js` and `notebook.css` provide the active workspace’s reader and source view. The index is temporary. It derives links from the original records and uses the same Markdown tokenizer for the reader and the graph. `note-markdown.js` escapes input and treats unsupported embeds as literal text.

`note-layout.js` relaxes small graphs and uses a bounded spatial partition for larger sets. `note-graph.js` draws either a flat network or a perspective projection of the 3D positions on a canvas. The map caches each layout until its input changes. The list renders up to 80 rows at once. Selecting **Nearby** restricts the graph to one hop. No remote dependencies or background simulation are required.

Run `node docs/widgets/benchmark-notes.cjs 1000 10000 100000` from the repository root for an optional Chromium benchmark. It measures opening the library, opening each graph, frame intervals during rotation and filtering with synthetic notes held in memory.

## Shared parts

- `page-actions.js` and `page-actions.css` handle sidebar creation, rename and duplication for pages and folders. Each copy gets a new ID. Widgets continue to read the same workspace records.

- `pages.js` stores folders in the page tree with `kind: 'folder'`. A folder lists its children and has no note or widgets of its own. Keep folders in the **Pages** pin picker and out of the note index and graph. Moving a folder moves the entire branch. Deleting it promotes its direct children one level. See `test-folders.cjs`.

- `test-folder-drag.cjs` checks the sidebar tree in Chromium and WebKit. Dropping on an edge reorders at the target row’s level. Dropping in the middle nests the item. A short hover reveals a collapsed folder during the drag. Cancelling restores its original state. The folder view and sidebar share the order saved in `railOrder`.

- `sidebar.js` and `sidebar.css` place **Pinned** below **All work**. The **+** picker has **Widgets**, **Pages** and **Notes** tabs. Widget and page menus and the **All notes** reader use the same pin controls. A page and its note share one pin that opens in the view chosen when pinning.

- Drop a page or folder on the **Pinned** heading to append a shortcut or between existing shortcuts to insert it there. Reuse an existing shortcut and its original destination when repositioning. `test-drag-to-pin.cjs` checks both browser engines and `test-sidebar-touch.cjs` exercises native touch events in Chromium.

- Each workspace saves its ordered shortcuts in `sidebarPins`. When that field is absent, load the legacy `widgetPins` list. An empty list is intentional. Widget pins use the page ID and widget key, with an empty page ID for the command centre. Note pins use stable IDs, including for saved memories. `test-widget-pins.cjs` checks focus, persistence and workspace isolation. `test-mixed-pins.cjs` checks reordering, page and reader destinations, renaming, removal and reload.

- Drag a shortcut by its label or handle with a mouse, or by its handle on touchscreens. Click or tap the handle for **Move up** and **Move down**, or focus it and press ↑ or ↓. Reordering shortcuts leaves `railOrder` intact. That field stores stable module and page IDs. The sidebar groups use existing module pins, page parents and an optional section for a top-level page. Keep `sources` in installation order because records use those indices. The move handlers update links and breadcrumbs without remounting open widgets.

- `pages.js` and `pages.css` connect the sidebar, page picker, breadcrumbs and per-page layouts. `pageDesk()` selects the centre, a stable module ID or a child page. Widgets use shared workspace records and local presentation settings. Backups store the tree under `pages` and validated icon keys under `pageIcons`. `test-pages.cjs` exercises both browser engines.

- `system.css` maps the [shared theme](../../web/appearance.css) to the workspace colours, type hierarchy, header, focus view, library and menu. `system.js` supplies the shared icons, behaviour, catalogue and task lists. The 15 [Phosphor Duotone icons](https://github.com/phosphor-icons/core) include the MIT notice in this file and the offline builds.
- `personalise.js` and `personalise.css` handle names, badges, image resizing and the full workspace background. Keep images in private workspace backups and out of public handouts and portable kits. Six of the shared icons are also available as command centre badges.
- `badge-picker.js` and `badge-picker.css` provide the offline picker on the heading and in Personalise. The workshop embeds the SVGs from the emoji release. A workspace stores a validated `appearance.glyph` such as `plain:kopi` in its backup. Keep these keys stable across releases.
- `layout.js` and `layout.css` define the starting arrangements, tile sizes and editor. Each page saves its own widths. Choosing a width opens Free grid. The first conversion pairs the two columns by row and keeps each widget in its original column slot. Earlier grids retain their saved order. Use Defaults to preview a fresh starter, then Done or Cancel.
- `student`, `teacher`, `tutor` and `counter` each have a renderer and stylesheet. `studio` covers development and freelance work. `commerce` covers operations and founders. Keep widget-specific styles inside the widget.
- The catalogue also offers shared views and a task list for each module. A list uses the same controls and can filter work and limit its rows. A widget can be removed and added again without deleting its records.

## Starter reference

The examples illustrate how to read the widgets. Personal workspaces use their own records and entered amounts. A sample code change, campaign or proof is an example of the decision. Connecting an external service is separate.

### [Study Hub](../template-packs.html#centre-student)

Give the week the most space. Keep the brief, recall practice and sources within reach.

| Widget | What the person needs to do | Interaction and information |
| --- | --- | --- |
| Study week | Plan a day without losing the week. | Choose a date to see its work alone. The plus under each day starts a study block for that date. |
| Assignment check | See what the assignment still needs. | A source count gives the progress bar a unit. The next line names the missing work and its deadline. |
| Practice again | Try the question before seeing the solution. | The answer stays covered until requested. The scratch area labels the attempt as unsaved, so practice never feels like a submission. |
| Reading list | Return to a passage while writing. | Numbered sources keep the subject and reading status close. Save the title, quotation and page together. |

### [Classroom](../template-packs.html#centre-teacher)

Run the lesson on the left. Use evidence from the class to decide what needs another pass on the right.

| Widget | What the person needs to do | Interaction and information |
| --- | --- | --- |
| Lesson timeline | Keep the learning goal in view while teaching. | Choose the lesson and step through the stages. Each stage has a teaching prompt, so the teacher can move on without opening the full plan. |
| Learner handout | Check exactly what learners will see. | The paper preview leaves room for working. Only learner fields reach the shared text and printable copy. The answer key stays private. |
| Needs review | Turn a common error into a teaching decision. | Read the affected group, the misconception and the suggested next step together. Open and Done keep earlier reviews available. |
| Catch-up packs | Give an absent learner a way back in. | Open the linked handout directly from the pack. Use the class, date and completion filter to find unfinished follow-up. |

### [Tutoring Studio](../template-packs.html#centre-tutor)

Separate private study from teaching commitments. Keep lesson prep, offered times and fees beside the week.

| Widget | What the person needs to do | Interaction and information |
| --- | --- | --- |
| My study & tutoring week | Find a teaching slot without sacrificing study time. | Two lanes share one date column. Add a study block or a lesson on the right day, then check the updated week when a lesson moves. |
| Next lesson | Prepare the next session in teaching order. | The preparation date sits above a short numbered sequence. Open the plan for the full lesson. |
| Available slots | Offer a few times without sharing the calendar. | Preview, copy or download just the proposed slots. Study blocks, private lessons and fees stay out of the learner copy. |
| Session fees | Check a fee after the lesson. | Review the dated record separately from the timetable. Recording the fee leaves payment collection to the tutor. |

### [Dev Workspace](../template-packs.html#centre-builder)

Read the proposed change against its checks, then review requests and the cost of each attempt.

| Widget | What the person needs to do | Interaction and information |
| --- | --- | --- |
| Change review | Check what changed before accepting a revision. | The example pairs file and line numbers with plus and minus signs. An empty review starts with scope and permitted files. |
| Release checks | Find the failing case behind a release decision. | The pass count leads into the individual cases. Keep the input, outcome and written verdict together so a failed check is easy to reproduce. |
| Feature queue | Tell a new capability from a defect. | Features and bug reports have separate counts and entry points. Capture the expected behaviour for a feature or the steps to reproduce a bug. |
| Model usage | Decide whether another run fits the budget. | Compare recorded costs line by line. The remaining amount sits below the deductions so the arithmetic is visible. |

### [Retail Desk](../template-packs.html#centre-shop)

Keep selling on the left. Check takings and stock at a glance, then follow a receipt across the full width.

| Widget | What the person needs to do | Interaction and information |
| --- | --- | --- |
| Point of sale | Build a basket from the products on the counter. | Pick a product by its picture, name and price. The basket keeps the item count and total together. Search appears as the catalogue grows. |
| Today’s sales | Read the same day by payment method or hour. | The total stays in place while the breakdown changes. The hourly view identifies the busiest time. |
| Low stock | Know which product needs replenishing. | Show the remaining quantity beside the product variant and its minimum. Open inventory for the stock change. |
| Recent sales | Find a sale without scanning the whole till history. | Filter by payment method. The receipt number, time and amount stay aligned for comparison. |

### [Operations Hub](../template-packs.html#centre-small)

Put the order across the top. Give shortages, outstanding money and delivery commitments their own space beneath it.

| Widget | What the person needs to do | Interaction and information |
| --- | --- | --- |
| Production | See which batch still needs packing. | A packed count sets the scale for the batch breakdown. The remaining work and the next blocker share the same view. |
| Materials needed | Work out exactly how much to buy. | The shortfall leads. Available and required quantities sit underneath so the buyer can check the number before ordering. |
| Balances due | Confirm the balance before following up. | Read the agreed total, deposit and remainder in order. The due date connects the arithmetic to a follow-up. |
| Dispatch schedule | Match a delivery to the person handling it. | Scan dates down the left and check the order, time, owner and status on the same row. |

### [Founder HQ](../template-packs.html#centre-entrepreneur)

Start with the cost of a qualified response. Follow the campaign through the publishing week, conversations and approved copy.

| Widget | What the person needs to do | Interaction and information |
| --- | --- | --- |
| Campaign results | Judge a campaign by what people did. | Compare enquiries, requests and wins with the spend. The example shows how much one sample request cost. |
| Social calendar | Find an open publishing day. | Day counts show the rhythm of the week. Choose a date to narrow the plan or start a post on a free day. |
| Leads | Pick the next conversation to follow up. | Each row pairs a business with a contact and a stage. Open and new counts distinguish the backlog from recent enquiries. |
| Brand library | Reuse the approved wording. | Copy the exact line beside its source record. Keep the asset name and usage details with the wording. |

### [Client Studio](../template-packs.html#centre-freelance)

Lead with the work the client sees. Keep scope, invoicing and reserved hours tied to the approval decision.

| Widget | What the person needs to do | Interaction and information |
| --- | --- | --- |
| Client approvals | Identify the proof still waiting for sign-off. | Numbered previews carry a written decision. The approval count above the row makes the remaining request clear. |
| Scope changes | Clarify the extra work before agreeing to it. | Compare the agreed deliverable and the new request with the pricing decision. Keep the original quote within reach. |
| Outstanding | Check what can be invoiced on approval. | Deduct the confirmed deposit from the quote. The outstanding amount stays beside the sign-off it depends on. |
| Retainer hours | Reserve time against the client’s allowance. | The weekly strip counts plans due. The reservation below gives the client, timing and hours, keeping planned work distinct from logged time. |
