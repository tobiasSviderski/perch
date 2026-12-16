// The "New…" dialog's state, so any place (toolbar, desktop menu, Nest) can open it.
import type { CollectionKind } from '$lib/kinds/collections.svelte';

export const addDialog = $state({
    open: false,
    kind: 'folder' as CollectionKind,
    tab: 'collection' as 'collection' | 'widget',
});

export function openAdd(kind: CollectionKind = 'folder') {
    addDialog.kind = kind;
    addDialog.tab = 'collection';
    addDialog.open = true;
}
