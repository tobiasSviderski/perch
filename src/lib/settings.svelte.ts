export type Mode = 'light' | 'dark' | 'system';
export type TreeOrder = 'custom' | 'az';
export type SidebarMode = 'library' | 'nest';
export type OpenIn = 'same' | 'new' | 'background';
export type UndoKeep = 'session' | 'always';
export type IconSource = 'site' | 'duckduckgo' | 'google';
export type IconFallback = 'globe' | 'letter';
export type IconSize = 'small' | 'medium' | 'large';
export type IconStyle = 'original' | 'tinted' | 'mono';

const KEY = 'settings';
const DEFULTS = {
    mode: 'system' as Mode,
    lightTheme: 'dentist',
    darkTheme: 'lagoon',
    background: null as { category: string, image: string } | null,

    treeOrder: 'custom' as TreeOrder,
    foldersFirst: false,
    hideEmptyFolders: false,

    sidebarPinned: true,

    sidebarOpen: true,
    sidebarWidth: 256,
    sidebarMode: 'library' as SidebarMode,

    openIn: 'same' as OpenIn,
    undoKeep: 'session' as UndoKeep,

    showIcons: true,
    iconSource: 'site' as IconSource,
    iconFallback: 'globe' as IconFallback,

    gridColumns: 8,
    gridRows: 5,
    iconSize: 'medium' as IconSize,
    // Inbox: move bookmarks saved straight into Other Bookmarks into the Inbox.
    inboxCatch: true,
    // Collections (Inbox, Queue…) also show in the Library tree.
    collectionsInLibrary: true,
    iconStyle: 'original' as IconStyle,
};

const query = matchMedia('(prefers-color-scheme: dark)');
export const system = $state({ dark: query.matches });
query.addEventListener('change', (e) => (system.dark = e.matches));

export function isDark() {
    return settings.mode === 'dark' || (settings.mode === 'system' && system.dark);
}

export const settings = $state({ ...DEFULTS });

export async function initSettings() {
    const stored = await browser.storage.local.get(KEY);
    Object.assign(settings, DEFULTS, stored[KEY]);
}

export function saveSettings() {
    browser.storage.local.set({ [KEY]: $state.snapshot(settings) });
}