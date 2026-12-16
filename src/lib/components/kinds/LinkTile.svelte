<script lang="ts">
    // Icon form of a link (a bookmark). Clicking goes to the page.
    import BookmarkIcon from "$lib/components/sidebar/BookmarkIcon.svelte";
    import IconLabel from "./IconLabel.svelte";
    import { settings } from "$lib/settings.svelte";
    import { ICON_SIZES } from "$lib/desktop/grid";
    import { openLink } from "$lib/open";
    import type { IconProps } from "$lib/kinds/types";

    let { node }: IconProps = $props();

    const size = $derived(ICON_SIZES[settings.iconSize]);
</script>

<a
    href={node.url}
    title={node.title}
    onclick={(e) => openLink(node.url!, e)}
    class="flex h-full w-full flex-col items-center justify-center gap-1.5 rounded-xl"
>
    <div
        class="grid place-items-center rounded-2xl bg-background/80 shadow-sm perch-tile"
        style:width="{size.tile}px"
        style:height="{size.tile}px"
    >
        <BookmarkIcon url={node.url} title={node.title} size={size.image} />
    </div>
    <IconLabel text={node.title} />
</a>
