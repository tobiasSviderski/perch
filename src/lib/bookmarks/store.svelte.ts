import { SvelteSet } from 'svelte/reactivity';
import { loadRoots } from './api';

type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;

export const openFolders = new SvelteSet<string>();
export const newFolders = new SvelteSet<string>();
export const bookmarks = $state({ roots: [] as BookmarkNode[] });
export const treeState = $state({ loaded: false});

// What is being dragged right now, shared by every tree (Library, Nest groups, later the desktop).
// `ids` holds every dragged bookmark when several are selected (id is the first).
// `fromFolder` / `fromDesktop` mark where the drag started.
// Reactive, so trees and the desktop can change their look while a drag is on.
export const dragState = $state({
    id: null as string | null,
    ids: [] as string[],
    fromFolder: false,
    fromDesktop: false,
});

// The bookmarks being dragged, one or many.
export function draggedIds() {
    if (dragState.ids.length) return [...dragState.ids];
    return dragState.id ? [dragState.id] : [];
}

export function clearDrag() {
    dragState.id = null;
    dragState.ids = [];
    dragState.fromFolder = false;
    dragState.fromDesktop = false;
}
const OPEN_KEY = 'openFolders';


let timer: ReturnType<typeof setTimeout> | undefined;
let started = false;

function refreshSoon() {
    clearTimeout(timer);
    timer = setTimeout(async () => {
        bookmarks.roots = await loadRoots();
    }, 100);
}

async function loadOpenFolders() {
    const stored = await browser.storage.local.get(OPEN_KEY);
    const ids = (stored[OPEN_KEY] as string[] | undefined) ?? ['toolbar_____'];
    for (const id of ids) openFolders.add(id);
    treeState.loaded = true;
}

export function initBookmarks() {
    if (started) return;
    started = true;
    loadOpenFolders();
    refreshSoon();
    browser.bookmarks.onCreated.addListener(refreshSoon);
    browser.bookmarks.onRemoved.addListener(refreshSoon);
    browser.bookmarks.onChanged.addListener(refreshSoon);
    browser.bookmarks.onMoved.addListener(refreshSoon);
}


export function saveOpenFolders(ids: string[]) {
    browser.storage.local.set({ [OPEN_KEY]: $state.snapshot(openFolders) });
}