<script lang="ts">
    // Draws any thing's icon form: finds its kind and uses that kind's Icon.
    import IconLabel from "$lib/components/kinds/IconLabel.svelte";
    import { settings } from "$lib/settings.svelte";
    import { ICON_SIZES } from "$lib/desktop/grid";
    import { kindOf } from "$lib/kinds/registry";
    import type { BookmarkNode } from "$lib/kinds/types";

    let {
        node,
        onopenfolder,
        dropTarget = false,
    }: {
        node?: BookmarkNode;
        onopenfolder?: (folder: BookmarkNode) => void;
        dropTarget?: boolean;
    } = $props();

    const size = $derived(ICON_SIZES[settings.iconSize]);
    const kind = $derived(node ? kindOf(node) : null);
</script>

{#if node && kind}
    <kind.Icon {node} {onopenfolder} {dropTarget} />
{:else}
    <!-- The bookmark was deleted outside Perch -->
    <div class="flex h-full flex-col items-center justify-center gap-1.5 opacity-60">
        <div
            class="grid place-items-center rounded-2xl border-2 border-dashed text-lg"
            style:width="{size.tile}px"
            style:height="{size.tile}px"
        >
            ?
        </div>
        <IconLabel text="Missing" />
    </div>
{/if}
