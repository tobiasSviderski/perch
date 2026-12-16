// What each collection kind looks like: the badge in the corner of its tile
// and taskbar button, and the words used for it in menus.
import type { Component } from 'svelte';
import PlayIcon from '@lucide/svelte/icons/play';
import InboxIcon from '@lucide/svelte/icons/inbox';
import ArchiveIcon from '@lucide/svelte/icons/archive';
import FolderIcon from '@lucide/svelte/icons/folder';
import TableIcon from '@lucide/svelte/icons/table';
import SparklesIcon from '@lucide/svelte/icons/sparkles';
import ListChecksIcon from '@lucide/svelte/icons/list-checks';
import CalendarClockIcon from '@lucide/svelte/icons/calendar-clock';
import type { CollectionKind } from './collections.svelte';

export type KindLook = {
    label: string;
    about: string; // one line, shown in "Turn into ›"
    color: string; // badge colour
    ink: string; // glyph colour on the badge
    Glyph: Component<{ size?: number; color?: string; strokeWidth?: number; class?: string }>;
};

export const KIND_LOOKS: Record<CollectionKind, KindLook> = {
    folder: { label: 'Folder', about: 'Keep bookmarks together', color: '#c9d6d5', ink: '#13282c', Glyph: FolderIcon },
    session: { label: 'Session', about: 'Open every page at once', color: '#7fcaf7', ink: '#04202f', Glyph: PlayIcon },
    inbox: { label: 'Inbox', about: 'New bookmarks land here', color: '#f5c06e', ink: '#2a1c05', Glyph: InboxIcon },
    archive: { label: 'Archive', about: 'Kept, but out of the way', color: '#aebbbc', ink: '#1c2425', Glyph: ArchiveIcon },
    database: { label: 'Database', about: 'Track things with your own columns', color: '#a3adff', ink: '#10163a', Glyph: TableIcon },
    queue: { label: 'Queue', about: 'Work through once; done drops off', color: '#74dcab', ink: '#062b1c', Glyph: ListChecksIcon },
    smart: { label: 'Smart folder', about: 'Gathers bookmarks by a rule', color: '#cdaeff', ink: '#24103f', Glyph: SparklesIcon },
    revisit: { label: 'Revisit', about: 'Comes back when it is due', color: '#f7a3af', ink: '#3a0d14', Glyph: CalendarClockIcon },
};
