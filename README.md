# Perch

Your bookmarks as a desktop on every new tab.

Perch is a Firefox extension. It replaces the new tab page with a desktop for your bookmarks. You get folders and links as icons, collections such as a reading queue, widgets, and windows you can open side by side. Everything works on your real Firefox bookmarks, so nothing is copied and nothing leaves your browser.

![The Perch desktop](docs/screenshots/01-desktop.png)

## The desktop

Folders and links sit on a grid, like icons on a computer desktop. Drag them anywhere. Icons that are in the way step aside, and two icons swap places when you drop one on the other.

- **Folders** show small icons of what is inside. You can also give a folder its own symbol and colour, as with *Work*, *Learning* and *Recipes* above.
- **Collections** carry a small badge: *Inbox* counts new bookmarks, *Weekly checks* shows a dot when something is due.
- **Widgets** add a clock, notes, a timer, world clocks or a calendar. A collection can also be shown as a widget, like the *Reading list* on the right.

## Windows

![Folder and collection windows with the taskbar](docs/screenshots/02-windows.png)

Open a folder or collection and it becomes a window. You can open several at once, move them, resize them, snap them to half the screen or maximise them. Minimised windows wait in the taskbar at the bottom, next to your spaces.

The *Lisbon trip* window is a **Database**: each bookmark is a row, and you add your own columns, such as status, notes or cost.

## Collections

![A reading queue with finished items](docs/screenshots/03-queue.png)

A collection is a Firefox folder that Perch treats in a special way. Turn any folder into one from its menu.

| Collection | What it does |
| --- | --- |
| **Inbox** | New bookmarks land here, so nothing gets lost in Other Bookmarks. |
| **Queue** | A reading list. Tick an item and it moves down to *Done*. |
| **Session** | A set of pages you open together, in one click. |
| **Revisit** | Pages to check every day, week or month. It shows what is due. |
| **Database** | Rows of bookmarks with your own columns. |
| **Smart folder** | Fills itself by a rule, such as "added this week". |
| **Archive** | Old things, kept out of the way. |

## Library and Nest

The sidebar has two views.

![The Library with the folder path](docs/screenshots/04-library.png)

The **Library** is your whole Firefox bookmark tree. Double-click a folder to go into it. The path above the tree shows where you are; click any part of it to go back up. Expand, collapse and the filter then work inside that folder only.

To move bookmarks a long way, drop them on the **tray** (the box icon, here holding 2 items). Then browse to the right folder and drag the tray there. Everything in it moves at once.

![The Nest with collections and saved folders](docs/screenshots/05-nest.png)

The **Nest** shows what you keep in the current space: its collections first, then its folders and links. Each space has its own Nest and its own desktop, for example *Home*, *Work* and *Side projects*.

## Open tabs

![Open tabs grouped by tab group, three selected](docs/screenshots/06-open-tabs.png)

*Nest › Open* lists your open tabs, grouped by tab group. Tick a few, or a whole group, and save them to a collection, such as your reading queue, or as a Session. Tick *Close them after* to tidy up as you save.

This works well if you keep Perch open as a pinned tab.

## Quick save

<img src="docs/screenshots/07-popup.png" alt="The toolbar popup" width="340">

The Perch button in the toolbar saves the page you are on without opening Perch. Pick a space and a collection, then press *Save*. If you have selected several tabs, or the page is in a tab group, you can save them all at once or as a Session.

## Light and dark

![Perch in dark mode](docs/screenshots/08-dark.png)

Perch follows your system's light or dark mode. Settings has themes for both, and a choice of backgrounds.

## Also inside

- **Undo** with Ctrl+Z for moves, deletes and desktop changes.
- **Keyboard shortcuts**: press `?` to see them all.
- **Back up and restore** all of Perch, and import or export bookmarks as a file any browser can read.
- Animations are short and switch off when your system asks for reduced motion.

## Privacy

Perch collects nothing and sends nothing. It has no account, no tracking and no analytics. Your bookmarks stay in Firefox, and Perch's own data stays in your browser. Site icons come from the sites themselves, unless you choose an icon service in Settings. See [docs/permissions.md](docs/permissions.md) for why Perch asks for each permission.

## Build it yourself

Perch is built with [WXT](https://wxt.dev), Svelte 5 and TypeScript.

```
npm install
npm run dev:firefox     # opens Firefox with Perch loaded
npm run zip:firefox     # makes the add-on zip and a source zip in .output/
```

Firefox 140 or newer.

## Feedback

Found a problem or missing something? Open an issue on GitHub. Settings › About has a button that copies the details a report needs.
