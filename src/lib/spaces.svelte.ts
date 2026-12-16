export type Group = { id: string; name: string; items: string[] };

// Something on the desktop: a bookmark or folder (target), or a widget.
export type DesktopItem = {
    id: string;
    target: string; // bookmark or folder id; "" for a widget
    cell: number; // its top-left cell
    widget?: string; // widget kind ("clock", "notes"…) instead of a bookmark
    form?: 'icon' | 'widget'; // a collection shown as a widget (a peek) instead of an icon
    w?: number; // width in cells (1 when missing)
    h?: number; // height in cells (1 when missing)
    data?: Record<string, unknown>; // a widget's own settings and content
};

// An open window on the desktop. Saved with its space, so new tabs bring it back.
export type WindowState = {
    id: string;
    target: string; // the collection it shows (a bookmark folder id for now)
    x: number;
    y: number;
    w: number;
    h: number;
    z: number; // stacking order: higher is in front
    mode: 'normal' | 'minimised' | 'maximised';
    prev?: { x: number; y: number; w: number; h: number }; // size before snapping
};

export type Space = {
    id: string;
    name: string;
    color: string;
    groups: Group[]; // no longer used: always empty (see loadSpaces)
    ungrouped: string[]; // everything saved in this space
    desktop: DesktopItem[];
    windows: WindowState[];
};



export const SPACE_COLORS = ['#2f6e6e', '#c4874d', '#7a6aa8', '#b5687a', '#5f8a5a', '#5a6b85'];

const KEY = 'spaces';

function newSpace(name: string, color: string, id: string = crypto.randomUUID()): Space {
    return { id, name, color, groups: [], ungrouped: [], desktop: [], windows: [] };
}

export const spaces = $state({
    list: [newSpace('Home', SPACE_COLORS[0]!, 'home')],
    currentId: 'home',
});

export function currentSpace(): Space {
    return spaces.list.find((s) => s.id === spaces.currentId) ?? spaces.list[0]!;
}

export async function loadSpaces() {
    followOutsideChanges();
    const stored = await browser.storage.local.get(KEY);
    const saved = stored[KEY] as { list: Partial<Space>[]; currentId: string } | undefined;
    if (!saved?.list?.length) return;
    spaces.list = saved.list.map((s) => ({ ...newSpace('Space', SPACE_COLORS[0]!), ...s }) as Space);
    spaces.currentId = saved.currentId;

    // Spaces no longer have groups: a space is one list of what you saved in it,
    // like a workspace. Older saved groups join that list once, in their order.
    let flattened = false;
    for (const space of spaces.list) {
        if (!space.groups.length) continue;
        space.ungrouped = [...new Set([...space.groups.flatMap((g) => g.items), ...space.ungrouped])];
        space.groups = [];
        flattened = true;
    }
    if (flattened) save();
}

export type SpaceSnapshot = {
    spaceId: string;
    desktop: DesktopItem[];
    ungrouped: string[];
    groups: Group[];
};

// A copy of the current space's desktop and Saved lists, so undo can put them back.
export function snapshotSpace(): SpaceSnapshot {
    const s = currentSpace();
    return $state.snapshot({ spaceId: s.id, desktop: s.desktop, ungrouped: s.ungrouped, groups: s.groups });
}

export function restoreSpace(snap: SpaceSnapshot) {
    const s = spaces.list.find((x) => x.id === snap.spaceId);
    if (!s) return;
    s.desktop = snap.desktop;
    s.ungrouped = snap.ungrouped;
    s.groups = snap.groups;
    save();
}

// Cells are numbered row by row, so a new column count would scramble icons.
// This keeps every icon on its row and column (squeezed in if columns shrink).
export function regrid(oldColumns: number, newColumns: number) {
    if (oldColumns === newColumns) return;
    for (const s of spaces.list) {
        const taken = new Set<number>();
        for (const item of [...s.desktop].sort((a, b) => a.cell - b.cell)) {
            const row = Math.floor(item.cell / oldColumns);
            // A wide widget is pulled left so it still fits.
            const col = Math.max(0, Math.min(item.cell % oldColumns, newColumns - (item.w ?? 1)));
            let cell = row * newColumns + col;
            while (taken.has(cell)) cell++;
            taken.add(cell);
            item.cell = cell;
        }
    }
    save();
}

// Several icons at once: `moves` maps desktop item id → new cell.
export function setCells(moves: Map<string, number>) {
    for (const item of currentSpace().desktop) {
        const cell = moves.get(item.id);
        if (cell !== undefined) item.cell = cell;
    }
    save();
}

export function saveSpaces() {
    save();
}

// What this tab last wrote, so its own saves aren't mistaken for outside ones.
let lastSaved = '';

function save() {
    const snap = $state.snapshot(spaces);
    lastSaved = JSON.stringify(snap);
    browser.storage.local.set({ [KEY]: snap });
}

// Another Perch tab or the toolbar popup changed the spaces: follow it,
// keeping the space this tab shows.
function followOutsideChanges() {
    browser.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' || !changes[KEY]) return;
        const next = changes[KEY].newValue as { list?: Partial<Space>[] } | undefined;
        if (!next?.list?.length || JSON.stringify(next) === lastSaved) return;
        spaces.list = next.list.map((s) => ({ ...newSpace('Space', SPACE_COLORS[0]!), ...s }) as Space);
        if (!spaces.list.some((s) => s.id === spaces.currentId)) spaces.currentId = spaces.list[0]!.id;
    });
}

export function switchSpace(id: string) {
    spaces.currentId = id;
    save();
}

export function addSpace(name: string) {
    const color = SPACE_COLORS[spaces.list.length % SPACE_COLORS.length]!;
    const space = newSpace(name, color);
    spaces.list.push(space);
    spaces.currentId = space.id;
    save();
}

export function renameSpace(id: string, name: string) {
    const space = spaces.list.find((s) => s.id === id);
    if (space && name) space.name = name;
    save();
}

export function recolorSpace(id: string, color: string) {
    const space = spaces.list.find((s) => s.id === id);
    if (space) space.color = color;
    save();
}

export function deleteSpace(id: string) {
    if (spaces.list.length <= 1) return;
    spaces.list = spaces.list.filter((s) => s.id !== id);
    if (spaces.currentId === id) spaces.currentId = spaces.list[0]!.id;
    save();
}

function findSpace(spaceId?: string): Space {
    return spaces.list.find((s) => s.id === (spaceId ?? spaces.currentId)) ?? currentSpace();
}

export function hasItem(space: Space, id: string) {
    return space.ungrouped.includes(id) || space.groups.some((g) => g.items.includes(id));
}

function takeOut(space: Space, id: string) {
    space.ungrouped = space.ungrouped.filter((x) => x !== id);
    for (const g of space.groups) g.items = g.items.filter((x) => x !== id);
}

export function saveItem(id: string, spaceId?: string) {
    const space = findSpace(spaceId);
    if (hasItem(space, id)) return;
    space.ungrouped.push(id);
    save();
}

export function removeItem(id: string) {
    takeOut(currentSpace(), id);
    save();
}

export function placeOnDesktop(target: string, cell: number) {
    const space = currentSpace();
    if (!hasItem(space, target)) space.ungrouped.push(target);
    const existing = space.desktop.find((d) => d.target === target);
    if (existing) existing.cell = cell;
    else space.desktop.push({ id: crypto.randomUUID(), target, cell });
    save();
}

export function moveOnDesktop(itemId: string, cell: number) {
    const space = currentSpace();
    const item = space.desktop.find((d) => d.id === itemId);
    if (!item) return;
    const other = space.desktop.find((d) => d.cell === cell && d.id !== itemId);
    if (other) other.cell = item.cell;
    item.cell = cell;
    save();
}

export function addWidget(widget: string, cell: number, w: number, h: number, data: Record<string, unknown> = {}) {
    currentSpace().desktop.push({ id: crypto.randomUUID(), target: '', widget, cell, w, h, data });
    save();
}

// Saves part of a widget's data (its text, a setting…).
export function setWidgetData(itemId: string, patch: Record<string, unknown>) {
    const item = currentSpace().desktop.find((d) => d.id === itemId);
    if (!item) return;
    item.data = { ...item.data, ...patch };
    save();
}

export function resizeWidget(itemId: string, w: number, h: number, cell: number, form?: 'icon' | 'widget') {
    const item = currentSpace().desktop.find((d) => d.id === itemId);
    if (!item) return;
    Object.assign(item, { w, h, cell });
    if (form) item.form = form;
    save();
}

export function removeFromDesktop(itemId: string) {
    const space = currentSpace();
    space.desktop = space.desktop.filter((d) => d.id !== itemId);
    save();
}