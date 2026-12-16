// Which kind each folder is. Firefox can't store this, so Perch keeps it by
// folder id, like the folder look. A folder with no entry is a plain Folder.
// Turning a folder into another kind only changes this label: no bookmark moves.
export type CollectionKind = 'folder' | 'session' | 'inbox' | 'archive' | 'database' | 'queue' | 'revisit' | 'smart';

import { ensureTable } from './fields.svelte';
import { ensureRule } from './rules.svelte';

export const KINDS_KEY = 'collectionKinds';

export const collectionKinds = $state<Record<string, CollectionKind>>({});

export async function loadCollectionKinds() {
    const stored = await browser.storage.local.get(KINDS_KEY);
    Object.assign(collectionKinds, stored[KINDS_KEY] ?? {});
    // The background script (Inbox) may change kinds too: follow it.
    browser.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' || !changes[KINDS_KEY]) return;
        const next = (changes[KINDS_KEY].newValue ?? {}) as Record<string, CollectionKind>;
        for (const id of Object.keys(collectionKinds)) if (!(id in next)) delete collectionKinds[id];
        Object.assign(collectionKinds, next);
    });
}

export function kindIdOf(folderId: string): CollectionKind {
    return collectionKinds[folderId] ?? 'folder';
}

export function setKind(folderId: string, kind: CollectionKind) {
    if (kind === 'inbox') {
        // There is one inbox: new bookmarks can only land in one place.
        for (const [id, k] of Object.entries(collectionKinds)) if (k === 'inbox') delete collectionKinds[id];
    }
    // Database, Queue and Revisit get their columns (existing ones are kept).
    ensureTable(folderId, kind);
    if (kind === 'smart') ensureRule(folderId);
    if (kind === 'folder') delete collectionKinds[folderId];
    else collectionKinds[folderId] = kind;
    browser.storage.local.set({ [KINDS_KEY]: $state.snapshot(collectionKinds) });
}
