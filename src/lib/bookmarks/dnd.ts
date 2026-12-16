import { moveNode } from './api';

type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;

export type Where = 'before' | 'after' | 'inside' | 'parent';

// `inset` leaves out an open drop gap at the row's top or bottom, so the
// row is judged by its own part only.
export function whereOnRow(
    event: DragEvent,
    row: HTMLElement,
    folder: boolean,
    canReorder: boolean,
    inset = { top: 0, bottom: 0 },
): Where | null {
    const box = row.getBoundingClientRect();
    const top = box.top + inset.top;
    const height = Math.max(1, box.height - inset.top - inset.bottom);
    const y = (event.clientY - top) / height;
    // A folder's "drop inside" zone is most of the row; only its thin top and
    // bottom edges mean "next to it", so dropping into a folder is easy to hit.
    if (folder && (!canReorder || (y > 0.2 && y < 0.8))) return 'inside';
    if (!canReorder) return 'parent';
    return y < 0.5 ? 'before' : 'after';
}

export async function moveBookmark(id: string, target: BookmarkNode, where: Where) {
    if (where === 'parent') {
        if (target.parentId) await moveNode(id, { parentId: target.parentId });
        return;
    }

    if (where === 'inside') {
        if (target.id) await moveNode(id, { parentId: target.id });
        return;
    }
    const [dragged] = await browser.bookmarks.get(id);
    let index = (target.index ?? 0) + (where === 'after' ? 1 : 0);
    if (dragged && dragged.parentId === target.parentId && (dragged.index ?? 0) < index) index -= 1;
    await moveNode(id, { parentId: target.parentId, index });
}
