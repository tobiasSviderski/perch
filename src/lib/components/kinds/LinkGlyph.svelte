<script lang="ts">
    // A link's small symbol: its site icon.
    import BookmarkIcon from "$lib/components/sidebar/BookmarkIcon.svelte";
    import type { BookmarkNode } from "$lib/kinds/types";

    let { node, size = 16 }: { node: BookmarkNode; size?: number } = $props();
</script>

<BookmarkIcon url={node.url} title={node.title} {size} />
