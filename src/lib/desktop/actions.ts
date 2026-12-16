// Desktop actions shared by the desktop itself and its folder windows.
import { moveNode } from '$lib/bookmarks/api';
import { record, recordAsOne } from '$lib/bookmarks/history.svelte';
import {
    currentSpace,
    placeOnDesktop,
    removeItem,
    removeFromDesktop,
    snapshotSpace,
    addWidget,
    resizeWidget,
    type DesktopItem,
} from '$lib/spaces.svelte';
import { settings } from '$lib/settings.svelte';

// Inside recordAsOne: lets undo put this space's desktop and Saved lists back.
export function rememberSpace() {
    record('', [{ type: 'space', snap: snapshotSpace() }]);
}

// Desktop-only changes (no bookmarks move) as one undo step.
export function desktopChange(label: string, change: () => void) {
    return recordAsOne(label, async () => {
        rememberSpace();
        change();
    });
}
import { takenBy, fits, freeSpot } from './grid';

// Where bookmarks go in Firefox when they are taken out of a folder onto the desktop.
const LOOSE = 'unfiled_____'; // Other Bookmarks

// Puts bookmarks on the desktop in free cells, starting at `wanted`, keeping their order.
export function placeAll(ids: string[], wanted = 0) {
    const columns = settings.gridColumns;
    // Every cell already in use, widgets' whole area included.
    const taken = takenBy(currentSpace().desktop.filter((d) => !ids.includes(d.target)), columns);
    let cell = wanted;
    for (const id of ids) {
        cell = freeSpot(taken, cell, 1, 1, columns);
        placeOnDesktop(id, cell);
        taken.add(cell);
    }
}

// Puts a new widget on the desktop, in the first place it fits.
export function addWidgetToDesktop(widget: string, label: string, w: number, h: number, data: Record<string, unknown> = {}) {
    const columns = settings.gridColumns;
    const cell = freeSpot(takenBy(currentSpace().desktop, columns), 0, w, h, columns);
    return desktopChange(`Added ${label}`, () => addWidget(widget, cell, w, h, data));
}

// A new size for a widget: it stays put if it still fits, otherwise moves to
// the next free place. `form` switches a collection between icon and widget.
export function resizeWidgetOnDesktop(item: DesktopItem, w: number, h: number, label: string, form?: 'icon' | 'widget') {
    const columns = settings.gridColumns;
    const others = takenBy(currentSpace().desktop.filter((d) => d.id !== item.id), columns);
    const cell = fits(others, item.cell, w, h, columns) ? item.cell : freeSpot(others, item.cell, w, h, columns);
    return desktopChange(`Resized ${label}`, () => resizeWidget(item.id, w, h, cell, form));
}

// Takes bookmarks out of their folder and onto the desktop (a move, not a copy).
export async function moveOutToDesktop(ids: string[], label: string, wanted = 0) {
    await recordAsOne(label, async () => {
        rememberSpace();
        for (const id of ids) await moveNode(id, { parentId: LOOSE });
        placeAll(ids, wanted);
    });
}

// Moves bookmarks into a folder in Firefox. Icons dragged from the desktop
// then leave it, because they now live in that folder.
export async function moveIntoFolder(ids: string[], folderId: string, label: string, fromDesktop = false) {
    const moving = ids.filter((id) => id !== folderId);
    await recordAsOne(label, async () => {
        if (fromDesktop) rememberSpace();
        for (const id of moving) await moveNode(id, { parentId: folderId });
        if (fromDesktop) moving.forEach(takeOffDesktop);
    });
    return moving;
}

// Removes a bookmark's icon from the desktop and from Saved in this space.
export function takeOffDesktop(target: string) {
    removeItem(target);
    for (const d of currentSpace().desktop.filter((d) => d.target === target)) removeFromDesktop(d.id);
}

export function nameFor(ids: string[], titleOf: (id: string) => string | undefined) {
    return ids.length === 1 ? `"${titleOf(ids[0]!) ?? 'item'}"` : `${ids.length} items`;
}
