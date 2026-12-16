// Every kind Perch knows, and how to tell which kind a bookmark is.
// Adding a new kind means adding one KindDef here.
import LinkTile from '$lib/components/kinds/LinkTile.svelte';
import FolderTile from '$lib/components/kinds/FolderTile.svelte';
import LinkGlyph from '$lib/components/kinds/LinkGlyph.svelte';
import FolderGlyph from '$lib/components/kinds/FolderGlyph.svelte';
import FolderWindow from '$lib/components/desktop/DesktopFolder.svelte';
import TableWindow from '$lib/components/kinds/TableWindow.svelte';
import SmartWindow from '$lib/components/kinds/SmartWindow.svelte';
import { ruleOf, runRule } from './rules.svelte';
import { bookmarks } from '$lib/bookmarks/store.svelte';
import { tableOf, setValue, isDue, today } from './fields.svelte';
import { launch } from '$lib/windows.svelte';
import { openLink } from '$lib/open';
import { kindIdOf } from './collections.svelte';
import { KIND_LOOKS } from './badges';
import type { BookmarkNode, KindDef, KindId } from './types';

// Components are read through getters: the folder window itself draws icons
// through this registry, and the getters keep that circle from breaking.
export const link: KindDef = {
    id: 'link',
    label: 'Link',
    color: '#9fb5b4',
    forms: ['icon'],
    get Icon() {
        return LinkTile;
    },
    get Glyph() {
        return LinkGlyph;
    },
    accepts: false,
    open(node, e) {
        if (node.url) openLink(node.url, e);
    },
};

// Everything a folder-based kind shares: a Firefox folder shown as a tile,
// opened as a window. Each collection kind starts from this and adds its own.
const folderBase = {
    forms: ['icon', 'window'],
    get Icon() {
        return FolderTile;
    },
    get Glyph() {
        return FolderGlyph;
    },
    get Window() {
        return FolderWindow;
    },
    accepts: true,
    open(node: BookmarkNode) {
        launch(node.id);
    },
} as Pick<KindDef, 'forms' | 'Icon' | 'Glyph' | 'Window' | 'accepts' | 'open'>;

function folderKind(own: Omit<KindDef, keyof typeof folderBase | 'label' | 'color'> & Partial<KindDef>): KindDef {
    const look = KIND_LOOKS[own.id as keyof typeof KIND_LOOKS];
    // Object.create and defineProperties keep the getters lazy instead of
    // reading them now (the components may not be loaded yet).
    const def = Object.assign(Object.create(folderBase), { label: look.label, color: look.color });
    return Object.defineProperties(def, Object.getOwnPropertyDescriptors(own));
}

// The pages (links) directly inside a folder.
function pagesOf(node: BookmarkNode) {
    return (node.children ?? []).filter((c) => c.url).map((c) => c.url!);
}

export const folder = folderKind({ id: 'folder' });

export const session = folderKind({
    id: 'session',
    status: (node) => {
        const n = pagesOf(node).length;
        return n ? `${n} page${n === 1 ? '' : 's'}` : null;
    },
    actions: [
        {
            label: 'Open all',
            run: (node) => pagesOf(node).forEach((url, i) => browser.tabs.create({ url, active: i === 0 })),
        },
        {
            label: 'Open all in a new window',
            run: (node) => {
                const urls = pagesOf(node);
                if (urls.length) browser.windows.create({ url: urls });
            },
        },
    ],
});

export const inbox = folderKind({
    id: 'inbox',
    // How many are waiting to be sorted.
    status: (node) => {
        const n = node.children?.length ?? 0;
        return n ? String(n) : null;
    },
});

export const archive = folderKind({ id: 'archive' });

// ---- Kinds with item fields: shown as a table window ----

function linksOf(node: BookmarkNode) {
    return (node.children ?? []).filter((c) => c.url);
}

export const database = folderKind({
    id: 'database',
    get Window() {
        return TableWindow;
    },
    status: (node) => {
        const n = linksOf(node).length;
        return n ? `${n} row${n === 1 ? '' : 's'}` : null;
    },
});

export const queue = folderKind({
    id: 'queue',
    get Window() {
        return TableWindow;
    },
    // "3/8": how many are done.
    status: (node) => {
        const rows = linksOf(node);
        if (!rows.length) return null;
        const values = tableOf(node.id).values;
        return `${rows.filter((r) => values[r.id]?.done).length}/${rows.length}`;
    },
    onItemOpened: (item, collection) => setValue(collection.id, item.id, 'done', true),
});

export const revisit = folderKind({
    id: 'revisit',
    get Window() {
        return TableWindow;
    },
    status: (node) => {
        const values = tableOf(node.id).values;
        const due = linksOf(node).filter((r) => isDue(values[r.id])).length;
        return due ? `${due} due` : null;
    },
    dot: (node) => {
        const values = tableOf(node.id).values;
        return linksOf(node).some((r) => isDue(values[r.id]));
    },
    onItemOpened: (item, collection) => setValue(collection.id, item.id, 'last', today()),
});

// ---- Smart folder: its items come from a rule, so nothing can be dropped in ----

export const smart = folderKind({
    id: 'smart',
    get Window() {
        return SmartWindow;
    },
    accepts: false,
    items: (node) => runRule(ruleOf(node.id), bookmarks.roots, node.id),
    status: (node) => {
        const n = runRule(ruleOf(node.id), bookmarks.roots, node.id).length;
        return n ? String(n) : null;
    },
});

export const KINDS: Record<KindId, KindDef> = { link, folder, session, inbox, archive, database, queue, revisit, smart };

// A bookmark is a Link; a folder is whatever kind Perch has recorded for it.
export function kindOf(node: BookmarkNode): KindDef {
    if (!node.children) return link;
    return KINDS[kindIdOf(node.id)] ?? folder;
}
