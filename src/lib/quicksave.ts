// What the toolbar popup saves, and where. The popup reads and writes storage
// directly (it never loads the new-tab page's state), and an open Perch tab
// follows the changes.

type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;
type StoredSpace = { id: string; name: string; color: string; ungrouped: string[] };

export type Destination = { id: string; title: string; kind: string };
export type SpaceChoice = { id: string; name: string; color: string; destinations: Destination[] };

// Kinds you can't drop bookmarks into.
const NO_DROP = new Set(['smart']);
const LAST_KEY = 'popupLast';

// Pages Firefox won't let an extension bookmark or reopen.
export const canSave = (url?: string) => !!url && /^(https?|ftp|file):/.test(url);

// Each space with the folders and collections saved in it, collections first.
// The Inbox is offered in every space.
export async function loadChoices(): Promise<{ spaces: SpaceChoice[]; currentId: string }> {
    const stored = await browser.storage.local.get(['spaces', 'collectionKinds']);
    const kinds = (stored.collectionKinds ?? {}) as Record<string, string>;
    const saved = stored.spaces as { list?: StoredSpace[]; currentId?: string } | undefined;
    const list = saved?.list?.length ? saved.list : [{ id: 'home', name: 'Home', color: '#2f6e6e', ungrouped: [] }];
    const inbox = Object.keys(kinds).find((id) => kinds[id] === 'inbox');

    const folders = new Map<string, BookmarkNode>();
    const wanted = [...new Set([...list.flatMap((s) => s.ungrouped ?? []), ...(inbox ? [inbox] : [])])];
    for (const id of wanted) {
        try {
            const [node] = await browser.bookmarks.get(id);
            if (node && !node.url) folders.set(id, node);
        } catch {
            // deleted outside Perch
        }
    }

    const spaces = list.map((s) => {
        const ids = [...(inbox ? [inbox] : []), ...(s.ungrouped ?? []).filter((id) => id !== inbox)];
        const destinations = ids
            .filter((id) => folders.has(id) && !NO_DROP.has(kinds[id] ?? ''))
            .map((id) => ({ id, title: folders.get(id)!.title || 'Untitled', kind: kinds[id] ?? 'folder' }));
        // Collections first, then plain folders; the order inside each is kept.
        destinations.sort((a, b) => Number(a.kind === 'folder') - Number(b.kind === 'folder'));
        return { id: s.id, name: s.name, color: s.color, destinations };
    });
    return { spaces, currentId: saved?.currentId ?? spaces[0]!.id };
}

export async function lastChoice(): Promise<{ space?: string; target?: string }> {
    return ((await browser.storage.local.get(LAST_KEY))[LAST_KEY] ?? {}) as { space?: string; target?: string };
}

export function rememberChoice(space: string, target: string) {
    return browser.storage.local.set({ [LAST_KEY]: { space, target } });
}

// Where this address is already bookmarked, as folder names.
export async function alreadySavedIn(url: string) {
    const found = await browser.bookmarks.search({ url });
    const names = new Set<string>();
    for (const b of found) {
        if (!b.parentId) continue;
        try {
            const [parent] = await browser.bookmarks.get(b.parentId);
            if (parent) names.add(parent.title || 'Untitled');
        } catch {
            // ignore
        }
    }
    return [...names];
}

export async function saveTabs(tabs: { title?: string; url?: string }[], folderId: string) {
    let saved = 0;
    for (const t of tabs) {
        if (!canSave(t.url)) continue;
        await browser.bookmarks.create({ parentId: folderId, title: t.title || t.url!, url: t.url! });
        saved++;
    }
    return saved;
}

// A new Session collection holding these tabs, saved in the chosen space.
export async function saveAsSession(tabs: { title?: string; url?: string }[], name: string, spaceId: string) {
    const folder = await browser.bookmarks.create({ parentId: 'unfiled_____', title: name });
    const saved = await saveTabs(tabs, folder.id);

    const stored = await browser.storage.local.get(['collectionKinds', 'spaces']);
    const kinds = (stored.collectionKinds ?? {}) as Record<string, string>;
    kinds[folder.id] = 'session';
    const spaces = stored.spaces as { list?: StoredSpace[] } | undefined;
    const space = spaces?.list?.find((s) => s.id === spaceId);
    if (space && !space.ungrouped.includes(folder.id)) space.ungrouped.push(folder.id);
    const changes: Record<string, unknown> = { collectionKinds: kinds };
    if (spaces?.list) changes.spaces = spaces;
    await browser.storage.local.set(changes);
    return saved;
}

// Brings an open Perch tab to the front, or opens one.
export async function openPerch() {
    const url = browser.runtime.getURL('/newtab.html');
    const [open] = await browser.tabs.query({ url, currentWindow: true });
    if (open?.id !== undefined) await browser.tabs.update(open.id, { active: true });
    else await browser.tabs.create({ url });
    window.close();
}
