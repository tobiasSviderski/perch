<script lang="ts">
    // "Turn into ›" for a folder: pick its kind. Only Perch's label changes;
    // the bookmarks stay exactly where they are, so it can always be undone.
    import * as ContextMenu from "$lib/components/ui/context-menu/index.js";
    import { kindIdOf, setKind, type CollectionKind } from "$lib/kinds/collections.svelte";
    import { KIND_LOOKS } from "$lib/kinds/badges";

    let { id }: { id: string } = $props();

    const current = $derived(kindIdOf(id));
    const order: CollectionKind[] = ["folder", "database", "queue", "revisit", "smart", "session", "inbox", "archive"];
</script>

<ContextMenu.Sub>
    <ContextMenu.SubTrigger>Turn into</ContextMenu.SubTrigger>
    <ContextMenu.SubContent class="w-64">
        <ContextMenu.RadioGroup value={current} onValueChange={(v) => setKind(id, v as CollectionKind)}>
            {#each order as k (k)}
                {@const look = KIND_LOOKS[k]}
                <ContextMenu.RadioItem value={k}>
                    <span class="flex items-start gap-2.5">
                        <look.Glyph size={16} color={look.color} class="mt-0.5 shrink-0" />
                        <span class="flex flex-col">
                            {look.label}
                            <span class="text-xs text-muted-foreground">{look.about}</span>
                        </span>
                    </span>
                </ContextMenu.RadioItem>
            {/each}
        </ContextMenu.RadioGroup>
        <ContextMenu.Separator />
        <p class="px-2 py-1.5 text-xs text-muted-foreground">
            Only Perch's label changes. Your bookmarks stay where they are.
        </p>
    </ContextMenu.SubContent>
</ContextMenu.Sub>
