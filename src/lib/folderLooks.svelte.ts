// How each folder looks on the desktop. Firefox can't store this, so Perch
// keeps it by folder id. The same in every space.
export type FolderStyle = 'contents' | 'plain';
export type FolderLook = { style: FolderStyle; color: string | null; icon: string };

const KEY = 'folderLooks';
const DEFAULT: FolderLook = { style: 'contents', color: null, icon: 'folder' };

export const FOLDER_COLORS = [
    '#4fb8b0', '#6b8af0', '#a07be8', '#e07aa0',
    '#e8875a', '#e8c25a', '#6fbf73', '#8a9a9c',
];

export const looks = $state<Record<string, FolderLook>>({});

export async function loadLooks() {
    const stored = await browser.storage.local.get(KEY);
    Object.assign(looks, stored[KEY] ?? {});
}

export function lookOf(id: string): FolderLook {
    return looks[id] ?? DEFAULT;
}

export function setLook(id: string, change: Partial<FolderLook>) {
    looks[id] = { ...lookOf(id), ...change };
    browser.storage.local.set({ [KEY]: $state.snapshot(looks) });
}