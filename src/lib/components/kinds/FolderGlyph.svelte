<script lang="ts">
    // A folder's small symbol: its chosen icon in its colour, plus a dot in
    // its kind's colour when it is a Session, Inbox… (taskbar, later the Nest).
    import { lookOf } from "$lib/folderLooks.svelte";
    import { FOLDER_ICONS, type FolderIconName } from "$lib/kinds/folderIcons";
    import type { BookmarkNode } from "$lib/kinds/types";
    import { kindIdOf } from "$lib/kinds/collections.svelte";
    import { KIND_LOOKS } from "$lib/kinds/badges";

    let { node, size = 16 }: { node: BookmarkNode; size?: number } = $props();

    const look = $derived(lookOf(node.id));
    const Glyph = $derived(FOLDER_ICONS[look.icon as FolderIconName] ?? FOLDER_ICONS.folder);
    const kindId = $derived(kindIdOf(node.id));
</script>

<span class="relative inline-grid shrink-0 place-items-center" class:opacity-60={kindId === "archive"}>
    <Glyph {size} color={look.color ?? "currentColor"} />
    {#if kindId !== "folder"}
        <span
            class="absolute -right-1 -bottom-1 size-2 rounded-full ring-2 ring-background"
            style:background={KIND_LOOKS[kindId].color}
        ></span>
    {/if}
</span>
