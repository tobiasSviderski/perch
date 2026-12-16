<script lang="ts">
    // A collection's widget form: a live peek at it on the desktop. The title
    // opens its window; the rest depends on the kind (a Queue's next items, a
    // Database's rows, what a Revisit has due…). Bookmarks can be dropped on it.
    import PlayIcon from "@lucide/svelte/icons/play";
    import { SvelteSet } from "svelte/reactivity";
    import { slide } from "svelte/transition";
    import { FINISH_MS, calm } from "$lib/motion";
    import FolderIcon from "@lucide/svelte/icons/folder";
    import BookmarkIcon from "$lib/components/sidebar/BookmarkIcon.svelte";
    import { kindOf } from "$lib/kinds/registry";
    import { KIND_LOOKS } from "$lib/kinds/badges";
    import { lookOf } from "$lib/folderLooks.svelte";
    import { FOLDER_ICONS, type FolderIconName } from "$lib/kinds/folderIcons";
    import { tableOf, setValue, isDue, nextVisit, relativeDay } from "$lib/kinds/fields.svelte";
    import { launch } from "$lib/windows.svelte";
    import { openLink } from "$lib/open";
    import type { CollectionKind } from "$lib/kinds/collections.svelte";

    type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;

    let { node }: { node: BookmarkNode } = $props();

    const kind = $derived(kindOf(node));
    const look = $derived(KIND_LOOKS[kind.id as CollectionKind] ?? KIND_LOOKS.folder);
    const folderLook = $derived(lookOf(node.id));
    const OwnGlyph = $derived(
        folderLook.style === "plain" ? FOLDER_ICONS[folderLook.icon as FolderIconName] : null,
    );
    const status = $derived(kind.status?.(node) ?? null);
    const main = $derived(kind.actions?.[0] ?? null);
    const values = $derived(tableOf(node.id).values);

    // What it holds: a Smart folder's come from its rule, the rest are its own.
    const items = $derived(kind.items?.(node) ?? node.children ?? []);
    const links = $derived(items.filter((c) => c.url));

    const queueOpen = $derived(links.filter((r) => !values[r.id]?.done));
    const queueDone = $derived(links.length - queueOpen.length);
    const revisitRows = $derived(
        [...links].sort((a, b) => (nextVisit(values[a.id]) ?? "").localeCompare(nextVisit(values[b.id]) ?? "")),
    );
    // A Database shows its first column next to each row.
    const firstField = $derived(tableOf(node.id).fields[0]);

    function open(e: MouseEvent, row: BookmarkNode) {
        kind.onItemOpened?.(row, node);
        openLink(row.url!, e);
    }

    // A ticked item is crossed out first, then slides away to Done.
    const finishing = new SvelteSet<string>();
    function tick(id: string, done: boolean) {
        if (!done || calm()) return setValue(node.id, id, "done", done);
        finishing.add(id);
        setTimeout(() => {
            setValue(node.id, id, "done", true);
            finishing.delete(id);
        }, FINISH_MS);
    }
</script>

<div class="flex h-full flex-col gap-2 text-sm" data-folder-tile={kind.accepts ? node.id : undefined}>
    <div class="flex items-center gap-2">
        <button
            onclick={() => launch(node.id)}
            title="Open “{node.title}” ({look.label.toLowerCase()})"
            class="flex min-w-0 flex-1 items-center gap-2 text-left font-semibold hover:underline"
        >
            <span class="grid shrink-0 place-items-center" title={look.label}>
                <look.Glyph size={16} color={look.color} />
            </span>
            {#if OwnGlyph}
                <span class="h-4 w-px shrink-0 bg-border" aria-hidden="true"></span>
                <OwnGlyph size={16} color={folderLook.color ?? "currentColor"} class="shrink-0" />
            {/if}
            <span class="truncate">{node.title}</span>
        </button>
        {#if status}<span class="shrink-0 text-xs" style:color={look.color}>{status}</span>{/if}
        {#if main}
            <button
                onclick={() => main.run(node)}
                title={main.label}
                aria-label={main.label}
                class="grid size-6 shrink-0 place-items-center rounded-md"
                style:background={look.color}
                style:color={look.ink}
            >
                <PlayIcon class="size-3" />
            </button>
        {/if}
    </div>

    {#if kind.id === "queue" && links.length}
        <div class="h-1.5 shrink-0 overflow-hidden rounded-full" style:background="color-mix(in oklab, {look.color} 20%, transparent)">
            <div class="h-full rounded-full" style:width="{(queueDone / links.length) * 100}%" style:background={look.color}></div>
        </div>
    {/if}

    <div class="min-h-0 flex-1 overflow-y-auto">
        {#if kind.id === "queue"}
            {#each queueOpen as row (row.id)}
                {@const crossed = finishing.has(row.id)}
                <div
                    out:slide={{ duration: calm() ? 0 : 220 }}
                    class="flex items-center gap-2 py-0.5 transition-opacity duration-300 motion-reduce:transition-none"
                    class:opacity-50={crossed}
                >
                    <input
                        type="checkbox"
                        aria-label="Done"
                        checked={crossed}
                        onchange={(e) => tick(row.id, e.currentTarget.checked)}
                        class="size-3.5 shrink-0 accent-primary"
                    />
                    <a href={row.url} onclick={(e) => open(e, row)} class="truncate hover:underline" class:line-through={crossed}>{row.title}</a>
                </div>
            {:else}
                <p class="text-xs text-muted-foreground">{links.length ? "All done." : "Empty."}</p>
            {/each}
        {:else if kind.id === "revisit"}
            {#each revisitRows as row (row.id)}
                {@const due = isDue(values[row.id])}
                <div class="flex items-center gap-2 py-0.5">
                    <BookmarkIcon url={row.url} title={row.title} size={14} />
                    <a href={row.url} onclick={(e) => open(e, row)} class="min-w-0 flex-1 truncate hover:underline">{row.title}</a>
                    <span class="shrink-0 text-xs" style:color={due ? look.color : undefined} class:text-muted-foreground={!due}>
                        {due ? "due" : relativeDay(nextVisit(values[row.id]))}
                    </span>
                </div>
            {:else}
                <p class="text-xs text-muted-foreground">Empty.</p>
            {/each}
        {:else if kind.id === "database"}
            {#each links as row (row.id)}
                {@const v = firstField ? values[row.id]?.[firstField.id] : null}
                <div class="flex items-center gap-2 py-0.5">
                    <BookmarkIcon url={row.url} title={row.title} size={14} />
                    <a href={row.url} onclick={(e) => open(e, row)} class="min-w-0 flex-1 truncate hover:underline">{row.title}</a>
                    {#if v !== null && v !== undefined && v !== ""}
                        <span class="max-w-28 shrink-0 truncate rounded-full bg-muted px-2 text-xs">
                            {typeof v === "boolean" ? (v ? "✓" : "") : String(v)}
                        </span>
                    {/if}
                </div>
            {:else}
                <p class="text-xs text-muted-foreground">Empty.</p>
            {/each}
        {:else}
            {#each items as row (row.id)}
                <div class="flex items-center gap-2 py-0.5">
                    {#if row.url}
                        <BookmarkIcon url={row.url} title={row.title} size={14} />
                        <a href={row.url} onclick={(e) => open(e, row)} class="truncate hover:underline">{row.title}</a>
                    {:else if row.children}
                        <FolderIcon class="size-3.5 shrink-0 text-muted-foreground" />
                        <button onclick={() => launch(row.id)} class="truncate text-left hover:underline">{row.title}</button>
                    {/if}
                </div>
            {:else}
                <p class="text-xs text-muted-foreground">
                    {kind.id === "smart" ? "Nothing matches its rule yet." : "Empty. Drop bookmarks here."}
                </p>
            {/each}
        {/if}
    </div>
</div>
