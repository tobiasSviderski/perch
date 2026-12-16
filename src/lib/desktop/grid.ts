import type { IconSize } from '$lib/settings.svelte';

// Pixel sizes for each icon size: grid row height, smallest column width,
// the icon tile, the site icon inside it, and the small icons on a folder.
export const ICON_SIZES: Record<IconSize, { row: number; column: number; tile: number; image: number; mini: number }> = {
    small: { row: 88, column: 80, tile: 44, image: 24, mini: 14 },
    medium: { row: 104, column: 96, tile: 56, image: 32, mini: 18 },
    large: { row: 132, column: 120, tile: 76, image: 44, mini: 24 },
};

export function cellFromPoint(e: DragEvent, grid: HTMLElement, columns: number, rowHeight: number) {
    const box = grid.getBoundingClientRect();
    const col = Math.floor(((e.clientX - box.left) / box.width) * columns);
    const row = Math.floor((e.clientY - box.top) / rowHeight);
    return Math.max(0, row) * columns + Math.min(columns - 1, Math.max(0, col));
}

export function freeCell(taken: Set<number>, wanted: number) {
    let cell = wanted;
    while (taken.has(cell)) cell++;
    return cell;
}

// ---- Items that span several cells (widgets) ----
// Cells are numbered row by row: cell = row × columns + column.

type Sized = { cell: number; w?: number; h?: number };

// Every cell an item covers.
export function cellsOf(item: Sized, columns: number): number[] {
    const w = item.w ?? 1;
    const h = item.h ?? 1;
    const row = Math.floor(item.cell / columns);
    const col = item.cell % columns;
    const cells: number[] = [];
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) cells.push((row + r) * columns + col + c);
    return cells;
}

// All cells taken by these items.
export function takenBy(items: Sized[], columns: number) {
    const taken = new Set<number>();
    for (const item of items) for (const cell of cellsOf(item, columns)) taken.add(cell);
    return taken;
}

// Does a w × h item fit with its top-left at `cell`?
export function fits(taken: Set<number>, cell: number, w: number, h: number, columns: number) {
    if ((cell % columns) + w > columns) return false;
    return cellsOf({ cell, w, h }, columns).every((c) => !taken.has(c));
}

// The first place from `wanted` on where a w × h item fits.
export function freeSpot(taken: Set<number>, wanted: number, w: number, h: number, columns: number) {
    let cell = Math.max(0, wanted);
    while (!fits(taken, cell, w, h, columns)) cell++;
    return cell;
}
