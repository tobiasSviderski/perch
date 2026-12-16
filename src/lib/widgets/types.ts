import type { Component } from 'svelte';
import type { DesktopItem } from '$lib/spaces.svelte';

// What every widget component receives: its desktop item (size, saved data)
// and a way to save its data.
export type WidgetProps = {
    item: DesktopItem;
    setData: (patch: Record<string, unknown>) => void;
};

export type WidgetSize = { w: number; h: number; label: string };

// One definition per widget, like the collection kinds.
export interface WidgetDef {
    id: string;
    label: string;
    about: string;
    sizes: WidgetSize[]; // the first is the size it starts at
    Component: Component<WidgetProps>;
    // Extra right-click menu items.
    menu?: (item: DesktopItem) => { label: string; run: () => void }[];
}
