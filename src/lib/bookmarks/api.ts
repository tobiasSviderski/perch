import { record, snapshot } from './history.svelte';

type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;

export async function loadRoots() {
    const [root] = await browser.bookmarks.getTree();
    return root?.children ?? [];
}

export async function updateNode(node: BookmarkNode, changes: { title?: string; url?: string }) {
    await browser.bookmarks.update(node.id, changes);
    record(`Edited "${node.title}"`, [
        { type: 'update', id: node.id, title: node.title, url: changes.url === undefined ? undefined : node.url },
    ]);
}

export async function deleteNode(node: BookmarkNode) {
    const [full] = await browser.bookmarks.getSubTree(node.id);
    if (!full?.parentId) return;
    if (full.children) await browser.bookmarks.removeTree(full.id);
    else await browser.bookmarks.remove(full.id);
    record(`Deleted "${full.title}"`, [
        { type: 'create', parentId: full.parentId, index: full.index ?? 0, node: snapshot(full) },
    ]);
}

export async function createFolder(parentId: string, title: string) {
    const folder = await browser.bookmarks.create({ parentId, title });
    record(`Created "${title}"`, [{ type: 'remove', id: folder.id, folder: true }]);
    return folder;
}

export async function sortFolder(folder: BookmarkNode) {
    const [full] = await browser.bookmarks.getSubTree(folder.id);
    const children = full?.children ?? [];
    const sorted = [...children].sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true }),
    );
    for (const [i, child] of sorted.entries()) {
        await browser.bookmarks.move(child.id, { parentId: folder.id, index: i });
    }
    record(`Sorted "${folder.title}"`, [{ type: 'order', parentId: folder.id, ids: children.map((c) => c.id) }]);
}

export async function moveNode(id: string, to: { parentId?: string; index?: number }) {
    const [before] = await browser.bookmarks.get(id);
    await browser.bookmarks.move(id, to);
    if (before?.parentId) {
        record(`Moved "${before.title}"`, [
            { type: 'move', id, parentId: before.parentId, index: before.index ?? 0 },
        ]);
    }
} 

// Open tabs and history entries are not bookmarks yet. Keeping one finds the
// existing bookmark for that address, or creates one in Other Bookmarks.
export async function bookmarkFor(url: string, title: string) {
    if (!/^https?:/.test(url)) return null;
    const [existing] = await browser.bookmarks.search({ url });
    if (existing) return existing;
    return browser.bookmarks.create({ parentId: 'unfiled_____', title: title || url, url });
}
