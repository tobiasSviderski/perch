// Perch's own data (not the bookmarks themselves): backing it up to a file,
// restoring it, and resetting it.
import { loadFile, saveFile, deleteFile } from '$lib/storage/files';

type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;

// The parts of Perch's data a restore can bring in, and the storage keys behind them.
export const COLLECTION_KEYS = ['collectionKinds', 'collectionTables', 'smartRules', 'folderLooks'];
const BACKGROUND = 'background';
// Kept out of backups: rebuilt by themselves (undo history, icon cache, open folders).
const LEFT_OUT = ['undoHistory', 'icons', 'openFolders'];

// How a bookmark or folder is found again on another computer, where Firefox's ids differ.
export type Fingerprint = { title: string; url?: string; path: string[] };

export type Backup = {
    perch: 'backup/1';
    exported: string;
    data: Record<string, unknown>;
    background?: string; // the custom background image, as a data: URL
    bookmarks: Record<string, Fingerprint>; // every bookmark and folder the data mentions
};

function walk(nodes: BookmarkNode[], path: string[], visit: (node: BookmarkNode, path: string[]) => void) {
    for (const node of nodes) {
        visit(node, path);
        if (node.children) walk(node.children, [...path, node.title], visit);
    }
}

function blobToDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

async function dataUrlToBlob(url: string) {
    return (await fetch(url)).blob();
}

export async function hasCustomBackground() {
    return !!(await loadFile(BACKGROUND));
}

export async function makeBackup(withBackground: boolean): Promise<Backup> {
    const all = await browser.storage.local.get(null);
    const data: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(all)) if (!LEFT_OUT.includes(key)) data[key] = value;

    // Note down every bookmark and folder the data refers to, by title, address and path.
    const text = JSON.stringify(data);
    const bookmarks: Record<string, Fingerprint> = {};
    const [root] = await browser.bookmarks.getTree();
    walk(root?.children ?? [], [], (node, path) => {
        if (text.includes(`"${node.id}"`)) bookmarks[node.id] = { title: node.title, url: node.url, path };
    });

    let background: string | undefined;
    if (withBackground) {
        const blob = await loadFile(BACKGROUND);
        if (blob) background = await blobToDataUrl(blob);
    }
    return { perch: 'backup/1', exported: new Date().toISOString(), data, background, bookmarks };
}

// Saves text as a file in the Downloads folder (no extra permission needed).
export function download(filename: string, text: string, type = 'application/json') {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function today() {
    return new Date().toISOString().slice(0, 10);
}

export async function saveBackupFile(withBackground: boolean) {
    const backup = await makeBackup(withBackground);
    download(`perch-backup-${today()}.json`, JSON.stringify(backup, null, 1));
}

export function readBackup(text: string): Backup {
    let parsed: Backup;
    try {
        parsed = JSON.parse(text);
    } catch {
        throw new Error("This file isn't a Perch backup (it isn't JSON).");
    }
    if (parsed?.perch !== 'backup/1' || typeof parsed.data !== 'object') {
        throw new Error("This file isn't a Perch backup.");
    }
    parsed.bookmarks ??= {};
    return parsed;
}

type SpacesData = { list: { id: string; name: string; ungrouped?: string[]; desktop?: { widget?: string }[] }[]; currentId?: string };

// What a backup holds, in numbers, for the restore preview.
export function summarise(backup: Backup) {
    const spaces = (backup.data.spaces as SpacesData | undefined)?.list ?? [];
    return {
        exported: new Date(backup.exported),
        spaces: spaces.map((s) => s.name),
        saved: spaces.reduce((n, s) => n + (s.ungrouped?.length ?? 0), 0),
        widgets: spaces.reduce((n, s) => n + (s.desktop?.filter((d) => d.widget).length ?? 0), 0),
        collections: Object.keys((backup.data.collectionKinds as object | undefined) ?? {}).length,
        settings: !!backup.data.settings,
        background: !!backup.background,
    };
}

// Finds each bookmark and folder the backup mentions in this Firefox and
// rewrites the backup's ids to match. Same computer: nothing changes.
async function reconnect(backup: Backup) {
    const [root] = await browser.bookmarks.getTree();
    const byId = new Map<string, BookmarkNode>();
    const byUrl = new Map<string, string>();
    const byPath = new Map<string, string>();
    walk(root?.children ?? [], [], (node, path) => {
        byId.set(node.id, node);
        if (node.url && !byUrl.has(node.url)) byUrl.set(node.url, node.id);
        if (node.children) byPath.set([...path, node.title].join('\u0000'), node.id);
    });

    const renamed = new Map<string, string>();
    let missing = 0;
    for (const [id, print] of Object.entries(backup.bookmarks)) {
        const here = byId.get(id);
        if (here && here.title === print.title && (here.url ?? '') === (print.url ?? '')) continue;
        const match = print.url ? byUrl.get(print.url) : byPath.get([...print.path, print.title].join('\u0000'));
        if (match) {
            if (match !== id) renamed.set(id, match);
        } else {
            missing++;
        }
    }
    let text = JSON.stringify(backup.data);
    for (const [from, to] of renamed) text = text.split(`"${from}"`).join(`"${to}"`);
    return { data: JSON.parse(text) as Record<string, unknown>, missing };
}

export type RestoreChoices = {
    spaces: 'add' | 'replace' | 'skip';
    collections: boolean;
    settings: boolean;
    background: boolean;
};

// Writes the chosen parts into storage. The page reloads afterwards, so
// everything starts again from the restored data.
export async function restore(backup: Backup, choices: RestoreChoices) {
    const { data, missing } = await reconnect(backup);
    const current = await browser.storage.local.get(null);
    const next: Record<string, unknown> = {};

    const imported = data.spaces as SpacesData | undefined;
    if (imported && choices.spaces === 'replace') {
        next.spaces = imported;
    } else if (imported && choices.spaces === 'add') {
        const mine = (current.spaces as SpacesData | undefined) ?? { list: [] };
        const ids = new Set(mine.list.map((s) => s.id));
        // A space with the same id gets a new one, so nothing is overwritten.
        const added = imported.list.map((s) => (ids.has(s.id) ? { ...s, id: crypto.randomUUID(), name: `${s.name} (restored)` } : s));
        next.spaces = { list: [...mine.list, ...added], currentId: mine.currentId ?? added[0]?.id };
    }

    if (choices.collections) {
        for (const key of COLLECTION_KEYS) {
            if (!data[key]) continue;
            next[key] = { ...((current[key] as object) ?? {}), ...(data[key] as object) };
        }
        // There is only one inbox: the restored one wins.
        const kinds = next.collectionKinds as Record<string, string> | undefined;
        const restoredInbox = Object.entries((data.collectionKinds as Record<string, string>) ?? {}).find(([, k]) => k === 'inbox')?.[0];
        if (kinds && restoredInbox) {
            for (const [id, k] of Object.entries(kinds)) if (k === 'inbox' && id !== restoredInbox) delete kinds[id];
        }
    }

    if (choices.settings && data.settings) next.settings = data.settings;

    await browser.storage.local.set(next);
    if (choices.background && backup.background) await saveFile(BACKGROUND, await dataUrlToBlob(backup.background));
    return { missing };
}

// Back to a fresh install. Never touches Firefox's bookmarks.
export async function reset(scope: 'settings' | 'all') {
    if (scope === 'settings') {
        await browser.storage.local.remove('settings');
        return;
    }
    await browser.storage.local.clear();
    await browser.storage.session?.clear();
    await deleteFile(BACKGROUND);
}
