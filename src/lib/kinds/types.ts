// The model every thing on the desktop follows.
//
// What a thing IS: a link (a bookmark), a collection (folder, database, queue…)
// or a widget (clock, notes…). How it is SHOWN: one of three forms.
import type { Component } from 'svelte';

export type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;

export type Form = 'icon' | 'widget' | 'window';

export type KindId = 'link' | 'folder' | 'session' | 'inbox' | 'archive' | 'database' | 'queue' | 'revisit' | 'smart';

// Props every kind's icon component receives.
export type IconProps = {
    node: BookmarkNode;
    // Set inside a folder window: a subfolder then opens in place instead of
    // in a new window. Without it, a folder uses its kind's `open`.
    onopenfolder?: (node: BookmarkNode) => void;
    // Something is being dragged over it and would be dropped inside.
    dropTarget?: boolean;
};

// Props every kind's window component receives.
export type WindowProps = { winId: string };

// Something a kind lets you do with the whole collection ("Open all").
export type KindAction = { label: string; run(node: BookmarkNode): void };

// One definition per kind. Everything shared (dragging, dropping, the window
// frame, the launch rule, the taskbar) works from this; a kind only fills in
// what is its own.
export interface KindDef {
    id: KindId;
    label: string;
    color: string; // its identity colour
    forms: Form[]; // which forms it allows
    Icon: Component<IconProps>;
    // A small symbol for it: taskbar buttons, and later the Nest.
    Glyph: Component<{ node: BookmarkNode; size?: number }>;
    Widget?: Component<{ node: BookmarkNode }>;
    Window?: Component<WindowProps>;
    // Can bookmarks be dropped into it?
    accepts: boolean;
    // What a click on its icon does.
    open(node: BookmarkNode, e?: MouseEvent): void;
    // A short live status for its tile and taskbar button ("5", "4 pages").
    status?(node: BookmarkNode): string | null;
    // Extra items for its right-click menu; the first is also a button in its window.
    actions?: KindAction[];
    // The bookmarks it holds, when that isn't simply the folder's own children
    // (a Smart folder's come from its rule). Used for the tile's preview.
    items?(node: BookmarkNode): BookmarkNode[];
    // Something needs attention (a Revisit page is due): a dot on its tile.
    dot?(node: BookmarkNode): boolean;
    // A bookmark inside it was opened from Perch (a Queue marks it done).
    onItemOpened?(item: BookmarkNode, collection: BookmarkNode): void;
}
