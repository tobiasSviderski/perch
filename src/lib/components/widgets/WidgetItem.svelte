<script lang="ts">
    // The card every widget sits in, and a collection shown as a widget (its
    // peek). The grip at the top (shown on hover) is what you drag, so typing or
    // clicking inside never starts a drag. Right-clicking inside a text field
    // gives the browser's own menu (copy, paste, spelling) instead of Perch's.
    import GripIcon from "@lucide/svelte/icons/grip-horizontal";
    import { WIDGETS } from "$lib/widgets/registry";
    import { setWidgetData, type DesktopItem } from "$lib/spaces.svelte";
    import CollectionPeek from "$lib/components/kinds/CollectionPeek.svelte";

    type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;

    let { item, node }: { item: DesktopItem; node?: BookmarkNode } = $props();

    const def = $derived(WIDGETS[item.widget ?? ""]);

    // Let text fields keep the browser's menu: stop the event before it reaches
    // the desktop's own right-click menu.
    function keepBrowserMenu(e: MouseEvent) {
        if ((e.target as Element).closest("input, textarea, select, [contenteditable]")) e.stopPropagation();
    }
</script>

<div class="group/w flex h-full flex-col overflow-hidden rounded-2xl border bg-background/75 shadow-sm backdrop-blur-xl">
    <div
        draggable="true"
        role="button"
        tabindex="-1"
        aria-label="Move {def?.label ?? node?.title ?? 'widget'}"
        title="Drag to move"
        class="flex h-5 shrink-0 cursor-grab items-center justify-center text-muted-foreground opacity-0 transition-opacity group-hover/w:opacity-100 active:cursor-grabbing"
    >
        <GripIcon class="size-4" />
    </div>
    <div class="min-h-0 flex-1 px-3 pb-3 select-text" role="presentation" oncontextmenu={keepBrowserMenu}>
        {#if node}
            <CollectionPeek {node} />
        {:else if def}
            <def.Component {item} setData={(patch) => setWidgetData(item.id, patch)} />
        {:else}
            <p class="text-sm text-muted-foreground">This widget isn't available.</p>
        {/if}
    </div>
</div>
