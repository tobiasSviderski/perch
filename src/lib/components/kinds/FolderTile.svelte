<script lang="ts">
    import { bump } from "$lib/motion";
    // Icon form of every folder-based kind: the folder's own look (a peek at
    // four sites, or its chosen icon and colour). Other kinds add a badge in the
    // corner and, where they have one, a short status ("5").
    import FolderIcon from "@lucide/svelte/icons/folder";
    import BookmarkIcon from "$lib/components/sidebar/BookmarkIcon.svelte";
    import IconLabel from "./IconLabel.svelte";
    import { settings } from "$lib/settings.svelte";
    import { ICON_SIZES } from "$lib/desktop/grid";
    import { launch } from "$lib/windows.svelte";
    import type { IconProps } from "$lib/kinds/types";
    import { lookOf } from "$lib/folderLooks.svelte";
    import { FOLDER_ICONS, type FolderIconName } from "$lib/kinds/folderIcons";
    import { kindOf } from "$lib/kinds/registry";
    import { KIND_LOOKS } from "$lib/kinds/badges";
    import type { CollectionKind } from "$lib/kinds/collections.svelte";

    let { node, onopenfolder, dropTarget = false }: IconProps = $props();

    const size = $derived(ICON_SIZES[settings.iconSize]);
    // The first four sites inside (a Smart folder's come from its rule).
    const minis = $derived(
        (kindOf(node).items?.(node) ?? node.children ?? []).filter((c) => c.url).slice(0, 4),
    );

    const look = $derived(lookOf(node.id));
    const Glyph = $derived(
        FOLDER_ICONS[look.icon as FolderIconName] ?? FOLDER_ICONS.folder,
    );

    const kind = $derived(kindOf(node));
    const badge = $derived(kind.id === "folder" ? null : KIND_LOOKS[kind.id as CollectionKind]);
    // Only short statuses fit on the tile; the taskbar shows longer ones.
    const status = $derived.by(() => {
        const text = kind.status?.(node) ?? null;
        return text && text.length <= 3 ? text : null;
    });
    const badgeSize = $derived(Math.max(18, Math.round(size.tile * 0.4)));

    // A colour tints the tile; the icon gets the full colour.
    const tint = $derived(
        look.color
            ? `color-mix(in oklab, ${look.color} 28%, transparent)`
            : undefined,
    );
</script>

<button
    title={node.title}
    class="flex h-full w-full flex-col items-center justify-center gap-1.5 rounded-xl"
    onclick={() => (onopenfolder ? onopenfolder(node) : launch(node.id))}
>
    <!-- The badge sits outside the tile, so the icon style (tinted, mono) leaves it alone -->
    <div class="relative" class:opacity-55={kind.id === "archive"}>
    <div
        data-folder-tile={kind.accepts ? node.id : undefined}
        class="grid place-items-center gap-1 rounded-2xl bg-background/60 shadow-sm backdrop-blur transition perch-tile"
        class:grid-cols-2={look.style === "contents"}
        class:p-2={look.style === "contents"}
        style:width="{size.tile}px"
        style:height="{size.tile}px"
        style:background-color={tint}
        style:outline={kind.id === "smart" ? `2px dashed ${badge?.color}` : undefined}
        style:outline-offset="-2px"
        class:ring-2={dropTarget}
        class:ring-primary={dropTarget}
        class:scale-110={dropTarget}
    >
        {#if look.style === "plain"}
            <Glyph
                size={Math.round(size.tile * 0.5)}
                color={look.color ?? "currentColor"}
            />
        {:else}
            {#each minis as m (m.id)}
                <BookmarkIcon url={m.url} title={m.title} size={size.mini} />
            {:else}
                <FolderIcon
                    class="col-span-2 row-span-2 size-6 text-muted-foreground"
                />
            {/each}
        {/if}
    </div>
    {#if badge}
        <span
            class="absolute -right-1.5 -bottom-1.5 grid place-items-center rounded-full border-2 border-background shadow-sm"
            style:width="{badgeSize}px"
            style:height="{badgeSize}px"
            style:background={badge.color}
            title={badge.label}
        >
            <badge.Glyph size={Math.round(badgeSize * 0.55)} color={badge.ink} strokeWidth={2.6} />
        </span>
    {/if}
    {#if !status && kind.dot?.(node)}
        <!-- something needs attention (a Revisit page is due) -->
        <span
            class="absolute -top-1 -right-1 size-3.5 rounded-full border-2 border-background"
            style:background={badge?.color ?? "var(--primary)"}
        ></span>
    {/if}
    {#if status}
        <span
            class="absolute -top-2 -right-2 grid h-5 min-w-5 place-items-center rounded-full border-2 border-background px-1 text-[11px] font-bold"
            style:background={badge?.color ?? "var(--primary)"}
            style:color={badge?.ink ?? "var(--primary-foreground)"}
        >
            {#key status}<span class="inline-block" in:bump>{status}</span>{/key}
        </span>
    {/if}
    </div>
    <IconLabel text={node.title} />
</button>
