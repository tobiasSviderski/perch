import { settings } from '$lib/settings.svelte';
import { restoreSpace, type SpaceSnapshot } from '$lib/spaces.svelte';

type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;

export type Snapshot = { title: string; url?: string; type?: string; children?: Snapshot[] };

export type UndoOp =
    | { type: 'move'; id: string; parentId: string; index: number }
    | { type: 'update'; id: string; title: string; url?: string }
    | { type: 'remove'; id: string; folder: boolean }
    | { type: 'create'; parentId: string; index: number; node: Snapshot }
    | { type: 'order'; parentId: string; ids: string[] }
    | { type: 'space'; snap: SpaceSnapshot };

type Entry = { label: string; ops: UndoOp[] };

const KEY = 'undoHistory';
const LIMIT = 30;

export const history = $state({
    entries: [] as Entry[],
    message: null as string | null,
    undoable: false,
});

function area() {
    return settings.undoKeep === 'always' ? browser.storage.local : browser.storage.session;
}

export async function loadHistory() {
    const stored = await area()?.get(KEY);
    history.entries = (stored?.[KEY] as Entry[] | undefined) ?? [];
}

export function saveHistory() {
    area()?.set({ [KEY]: $state.snapshot(history.entries) });
}

let timer: ReturnType<typeof setTimeout> | undefined;

function show(message: string, undoable: boolean) {
    history.message = message;
    history.undoable = undoable;
    clearTimeout(timer);
    timer = setTimeout(() => (history.message = null), 6000);
}

export function snapshot(node: BookmarkNode): Snapshot {
    return {
        title: node.title,
        url: node.url,
        type: (node as { type?: string }).type,
        children: node.children?.map(snapshot),
    };
}

let batch: UndoOp[][] | null = null;

export function record(label: string, ops: UndoOp[]) {
    if (batch) {
        batch.push(ops);
        return;
    }
    history.entries = [...history.entries, { label, ops }].slice(-LIMIT);
    saveHistory();
    show(label, true);
}

// Runs several changes (moving 5 bookmarks, say) as a single undo step.
// Undo then reverses them in the opposite order, so positions come back right.
export async function recordAsOne<T>(label: string, work: () => Promise<T>): Promise<T> {
    if (batch) return work();
    batch = [];
    try {
        return await work();
    } finally {
        const parts = batch;
        batch = null;
        if (parts.length) record(label, parts.reverse().flat());
    }
}

export async function undo() {
    const entry = history.entries.at(-1);
    if (!entry) return;
    history.entries = history.entries.slice(0, -1);
    saveHistory();
    for (const op of entry.ops) {
        try {
            await runOp(op);
        } catch (err) {
            console.warn('Could not undo', op, err);
        }
    }
    show(`Undone: ${entry.label}`, false);
}

async function runOp(op: UndoOp) {
    switch (op.type) {
        case 'move':
            await browser.bookmarks.move(op.id, { parentId: op.parentId, index: op.index });
            break;
        case 'update':
            await browser.bookmarks.update(op.id, op.url === undefined ? { title: op.title } : { title: op.title, url: op.url });
            break;
        case 'remove':
            if (op.folder) await browser.bookmarks.removeTree(op.id);
            else await browser.bookmarks.remove(op.id);
            break;
        case 'create':
            await recreate(op.node, op.parentId, op.index);
            break;
        case 'space':
            restoreSpace(op.snap);
            break;
        case 'order':
            for (const [i, id] of op.ids.entries()) {
                await browser.bookmarks.move(id, { parentId: op.parentId, index: i });
            }
            break;
    }
}

async function recreate(node: Snapshot, parentId: string, index?: number) {
    const details: Record<string, unknown> = { parentId, index, title: node.title, url: node.url };
    if (node.type) details.type = node.type;
    const made = await browser.bookmarks.create(details as Parameters<typeof browser.bookmarks.create>[0]);
    for (const child of node.children ?? []) await recreate(child, made.id);
}