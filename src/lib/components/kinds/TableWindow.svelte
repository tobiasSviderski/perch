<script lang="ts">
    // Window form of Database, Queue and Revisit: the folder's links as rows,
    // with the collection's own columns. Queue folds its done items away and
    // shows progress; Revisit sorts due pages first and shows when each is next due.
    import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
    import PlusIcon from "@lucide/svelte/icons/plus";
    import { SvelteSet } from "svelte/reactivity";
    import { fade } from "svelte/transition";
    import { FINISH_MS, calm } from "$lib/motion";
    import ChevronDownIcon from "@lucide/svelte/icons/chevron-down";
    import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
    import EllipsisIcon from "@lucide/svelte/icons/ellipsis";
    import WindowFrame from "$lib/components/desktop/WindowFrame.svelte";
    import BookmarkIcon from "$lib/components/sidebar/BookmarkIcon.svelte";
    import EditBookmarkDialog from "$lib/components/sidebar/EditBookmarkDialog.svelte";
    import { bookmarks, dragState, draggedIds, clearDrag } from "$lib/bookmarks/store.svelte";
    import { indexTree } from "$lib/bookmarks/view";
    import { updateNode, deleteNode } from "$lib/bookmarks/api";
    import { findWindow } from "$lib/windows.svelte";
    import { kindOf } from "$lib/kinds/registry";
    import { KIND_LOOKS } from "$lib/kinds/badges";
    import type { CollectionKind } from "$lib/kinds/collections.svelte";
    import {
        tableOf,
        setValue,
        addField,
        renameField,
        setFieldType,
        setOptions,
        removeField,
        nextVisit,
        isDue,
        relativeDay,
        type Field,
        type FieldType,
    } from "$lib/kinds/fields.svelte";
    import { moveIntoFolder, nameFor } from "$lib/desktop/actions";
    import { openLink } from "$lib/open";
    import type { WindowProps } from "$lib/kinds/types";

    type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;

    let { winId }: WindowProps = $props();

    const ws = $derived(findWindow(winId));
    const index = $derived(indexTree(bookmarks.roots));
    const node = $derived(index.get(ws?.target ?? ""));
    const kind = $derived(node ? kindOf(node) : null);
    const look = $derived(kind ? KIND_LOOKS[kind.id as CollectionKind] : null);
    const table = $derived(node ? tableOf(node.id) : null);
    const isQueue = $derived(kind?.id === "queue");
    const isRevisit = $derived(kind?.id === "revisit");

    // Rows: the links directly inside the folder.
    const rows = $derived((node?.children ?? []).filter((c) => c.url));
    const valuesOf = (row: BookmarkNode) => table?.values[row.id];

    // Queue: open items, with the done ones folded away below.
    const openRows = $derived(isQueue ? rows.filter((r) => !valuesOf(r)?.done) : rows);
    const doneRows = $derived(isQueue ? rows.filter((r) => valuesOf(r)?.done) : []);
    let showDone = $state(false);

    // Revisit: due pages first, then by the day they are next due.
    const shownRows = $derived(
        isRevisit
            ? [...openRows].sort((a, b) => (nextVisit(valuesOf(a)) ?? "").localeCompare(nextVisit(valuesOf(b)) ?? ""))
            : openRows,
    );

    // The columns shown: a Queue's "Done" is the checkbox at the start, not a column.
    const columns = $derived((table?.fields ?? []).filter((f) => !(isQueue && f.id === "done")));

    // Every cell in a row: Queue's checkbox, Title, the columns, Revisit's Next,
    // the ⋯ menu. Rows spanning the table ("Done (3)") use exactly this many:
    // a fixed-layout table would count extra ones as real columns.
    const colCount = $derived((isQueue ? 1 : 0) + 1 + columns.length + (isRevisit ? 1 : 0) + 1);

    function open(e: MouseEvent, row: BookmarkNode) {
        if (node) kind?.onItemOpened?.(row, node);
        openLink(row.url!, e);
    }

    // A choice gets a steady colour from its own text.
    function hueOf(text: string) {
        return [...text].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) % 360, 11);
    }

    // ---- Editing columns and rows (one small name dialog for everything) ----

    let dialogOpen = $state(false);
    let dialog = $state({ heading: "", title: "", url: null as string | null, save: (_t: string, _u?: string) => {} });

    function ask(heading: string, title: string, save: (t: string, u?: string) => void, url: string | null = null) {
        dialog = { heading, title, url, save };
        dialogOpen = true;
    }

    const TYPES: { id: FieldType; label: string }[] = [
        { id: "text", label: "Text" },
        { id: "number", label: "Number" },
        { id: "select", label: "Choice" },
        { id: "date", label: "Date" },
        { id: "check", label: "Checkbox" },
    ];

    // ---- Adding rows: paste an address, or drop bookmarks onto the window ----

    let newUrl = $state("");

    async function addRow() {
        if (!node || !newUrl.trim()) return;
        let url = newUrl.trim();
        if (!/^[a-z]+:/i.test(url)) url = `https://${url}`;
        try {
            const title = new URL(url).hostname.replace(/^www\./, "");
            await browser.bookmarks.create({ parentId: node.id, title, url });
            newUrl = "";
        } catch {
            // Not an address: leave the text so it can be fixed.
        }
    }

    let dropping = $state(false);

    async function drop(e: DragEvent) {
        e.preventDefault();
        dropping = false;
        const ids = draggedIds();
        const fromDesktop = dragState.fromDesktop;
        clearDrag();
        if (!node || !ids.length) return;
        try {
            await moveIntoFolder(ids, node.id, `Moved ${nameFor(ids, (id) => index.get(id)?.title)}`, fromDesktop);
        } catch (err) {
            console.warn("Firefox refused the move", err);
        }
    }

    // A ticked Queue item is crossed out first, then slides down to Done.
    const finishing = new SvelteSet<string>();
    function tick(row: BookmarkNode, done: boolean) {
        if (!node) return;
        const folder = node.id;
        if (!done || calm()) return setValue(folder, row.id, "done", done);
        finishing.add(row.id);
        setTimeout(() => {
            setValue(folder, row.id, "done", true);
            finishing.delete(row.id);
        }, FINISH_MS);
    }
</script>

{#snippet cell(row: BookmarkNode, f: Field)}
    {@const v = valuesOf(row)?.[f.id]}
    {@const set = (value: unknown) => node && setValue(node.id, row.id, f.id, value)}
    {#if f.type === "check"}
        <input type="checkbox" checked={!!v} onchange={(e) => set(e.currentTarget.checked)} class="size-4 accent-primary" />
    {:else if f.type === "select"}
        <select
            value={String(v ?? "")}
            onchange={(e) => set(e.currentTarget.value || null)}
            class="max-w-full rounded-full border-0 px-2 py-0.5 text-xs"
            style:background={v ? `hsl(${hueOf(String(v))} 45% 45% / 0.25)` : "transparent"}
        >
            <option value="">—</option>
            {#each f.options ?? [] as option (option)}
                <option value={option}>{option}</option>
            {/each}
        </select>
    {:else if f.type === "date"}
        <input
            type="date"
            value={String(v ?? "")}
            onchange={(e) => set(e.currentTarget.value || null)}
            class="rounded border border-transparent bg-transparent px-1 text-xs hover:border-border"
        />
    {:else}
        <input
            type={f.type === "number" ? "number" : "text"}
            value={String(v ?? "")}
            onchange={(e) => {
                const raw = e.currentTarget.value;
                set(raw === "" ? null : f.type === "number" ? Number(raw) : raw);
            }}
            class="w-full min-w-16 rounded border border-transparent bg-transparent px-1 py-0.5 hover:border-border focus:border-ring focus:outline-none"
        />
    {/if}
{/snippet}

{#snippet rowView(row: BookmarkNode, done = false)}
    {@const due = isRevisit && isDue(valuesOf(row))}
    {@const crossed = done || finishing.has(row.id)}
    <tr
        in:fade={{ duration: calm() ? 0 : 200 }}
        class="group border-b border-border/50 transition-opacity duration-300 motion-reduce:transition-none"
        class:opacity-60={crossed}
    >
        {#if isQueue}
            <td class="w-8 py-1.5 pl-2">
                <input
                    type="checkbox"
                    aria-label="Done"
                    checked={!!valuesOf(row)?.done || finishing.has(row.id)}
                    onchange={(e) => node && tick(row, e.currentTarget.checked)}
                    class="size-4 accent-primary"
                />
            </td>
        {/if}
        <td class="max-w-0 py-1.5 pr-3 pl-2">
            <a
                href={row.url}
                onclick={(e) => open(e, row)}
                title={row.url}
                class="flex min-w-0 items-center gap-2 hover:underline"
                class:line-through={crossed}
            >
                <BookmarkIcon url={row.url} title={row.title} size={16} />
                <span class="truncate">{row.title}</span>
            </a>
        </td>
        {#each columns as f (f.id)}
            <td class="py-1 pr-2">{@render cell(row, f)}</td>
        {/each}
        {#if isRevisit}
            <td class="py-1 pr-2 text-xs whitespace-nowrap" style:color={due ? look?.color : undefined}>
                {due ? "due" : relativeDay(nextVisit(valuesOf(row)))}
            </td>
        {/if}
        <td class="w-8 pr-1 text-right">
            <DropdownMenu.Root>
                <DropdownMenu.Trigger
                    aria-label="Row actions"
                    class="rounded p-1 text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-accent focus:opacity-100"
                >
                    <EllipsisIcon class="size-4" />
                </DropdownMenu.Trigger>
                <DropdownMenu.Content align="end" class="w-40">
                    <DropdownMenu.Item
                        onSelect={() => ask("Edit bookmark", row.title, (title, url) => updateNode(row, url ? { title, url } : { title }), row.url ?? "")}
                    >
                        Edit…
                    </DropdownMenu.Item>
                    <DropdownMenu.Item class="text-destructive" onSelect={() => deleteNode(row)}>Delete</DropdownMenu.Item>
                </DropdownMenu.Content>
            </DropdownMenu.Root>
        </td>
    </tr>
{/snippet}

{#if node && kind && look && table}
    <WindowFrame {winId} label={node.title}>
        {#snippet title()}
            <look.Glyph size={18} color={look.color} class="shrink-0" />
            <span class="truncate">{node.title}</span>
        {/snippet}
        {#snippet extra()}
            {#if kind.status?.(node)}
                <span class="text-sm" style:color={look.color}>
                    {isQueue ? `${kind.status(node)} done` : kind.status(node)}
                </span>
            {/if}
        {/snippet}

        {#if isQueue && rows.length}
            <div class="h-1.5 overflow-hidden rounded-full" style:background="color-mix(in oklab, {look.color} 20%, transparent)">
                <div class="h-full rounded-full transition-all" style:width="{(doneRows.length / rows.length) * 100}%" style:background={look.color}></div>
            </div>
        {/if}

        <div
            role="region"
            aria-label="{node.title} rows"
            class="min-h-0 flex-1 overflow-auto rounded-lg border transition-colors"
            class:border-primary={dropping}
            ondragover={(e) => {
                if (!dragState.id) return;
                e.preventDefault();
                dropping = true;
            }}
            ondragleave={(e) => {
                if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) dropping = false;
            }}
            ondrop={drop}
        >
            <table class="w-full table-fixed border-collapse text-sm">
                <thead class="sticky top-0 z-10 bg-background/95 text-left text-xs text-muted-foreground backdrop-blur">
                    <tr class="border-b">
                        {#if isQueue}<th class="w-8"></th>{/if}
                        <th class="py-2 pr-3 pl-2 font-medium">Title</th>
                        {#each columns as f (f.id)}
                            <th class="py-1 pr-2 font-medium">
                                <DropdownMenu.Root>
                                    <DropdownMenu.Trigger class="flex items-center gap-1 rounded px-1 py-1 hover:bg-accent hover:text-foreground">
                                        {f.name}<ChevronDownIcon class="size-3" />
                                    </DropdownMenu.Trigger>
                                    <DropdownMenu.Content class="w-48">
                                        <DropdownMenu.Item onSelect={() => ask("Rename column", f.name, (n) => renameField(node.id, f.id, n))}>
                                            Rename…
                                        </DropdownMenu.Item>
                                        {#if f.type === "select"}
                                            <DropdownMenu.Item
                                                onSelect={() =>
                                                    ask("Choices, separated by commas", (f.options ?? []).join(", "), (t) =>
                                                        setOptions(node.id, f.id, t.split(",").map((o) => o.trim()).filter(Boolean)),
                                                    )}
                                            >
                                                Edit choices…
                                            </DropdownMenu.Item>
                                        {/if}
                                        {#if !f.locked}
                                            <DropdownMenu.Sub>
                                                <DropdownMenu.SubTrigger>Type</DropdownMenu.SubTrigger>
                                                <DropdownMenu.SubContent class="w-36">
                                                    <DropdownMenu.RadioGroup value={f.type} onValueChange={(t) => setFieldType(node.id, f.id, t as FieldType)}>
                                                        {#each TYPES as t (t.id)}
                                                            <DropdownMenu.RadioItem value={t.id}>{t.label}</DropdownMenu.RadioItem>
                                                        {/each}
                                                    </DropdownMenu.RadioGroup>
                                                </DropdownMenu.SubContent>
                                            </DropdownMenu.Sub>
                                            <DropdownMenu.Separator />
                                            <DropdownMenu.Item
                                                class="text-destructive"
                                                onSelect={() => confirm(`Delete the column "${f.name}" and its values?`) && removeField(node.id, f.id)}
                                            >
                                                Delete column
                                            </DropdownMenu.Item>
                                        {:else}
                                            <p class="px-2 py-1.5 text-xs text-muted-foreground">
                                                Part of {look.label}: turn it into a Database to change this column.
                                            </p>
                                        {/if}
                                    </DropdownMenu.Content>
                                </DropdownMenu.Root>
                            </th>
                        {/each}
                        {#if isRevisit}<th class="w-24 py-2 pr-2 font-medium">Next</th>{/if}
                        <th class="w-8 pr-1 text-right">
                            {#if kind.id === "database"}
                                <button
                                    aria-label="Add column"
                                    title="Add column"
                                    onclick={() => ask("New column", "New column", (n) => addField(node.id, n || "New column"))}
                                    class="rounded p-1 hover:bg-accent hover:text-foreground"
                                >
                                    <PlusIcon class="size-4" />
                                </button>
                            {/if}
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {#each shownRows as row (row.id)}
                        {@render rowView(row)}
                    {:else}
                        <tr>
                            <td colspan={colCount} class="px-3 py-6 text-center text-muted-foreground">
                                {isQueue && doneRows.length ? "All done." : "Empty. Paste an address below, or drop bookmarks here."}
                            </td>
                        </tr>
                    {/each}
                    {#if doneRows.length}
                        <tr>
                            <td colspan={colCount} class="px-2 pt-3 pb-1">
                                <button
                                    onclick={() => (showDone = !showDone)}
                                    class="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                                >
                                    <ChevronRightIcon class="size-3.5 transition-transform {showDone ? 'rotate-90' : ''}" />
                                    Done ({doneRows.length})
                                </button>
                            </td>
                        </tr>
                        {#if showDone}
                            {#each doneRows as row (row.id)}
                                {@render rowView(row, true)}
                            {/each}
                        {/if}
                    {/if}
                </tbody>
            </table>
        </div>

        <form
            class="flex gap-2"
            onsubmit={(e) => {
                e.preventDefault();
                addRow();
            }}
        >
            <input
                bind:value={newUrl}
                placeholder="Add a page: paste its address"
                class="min-w-0 flex-1 rounded-md border bg-background px-3 py-1.5 text-sm"
            />
            <button
                type="submit"
                class="rounded-md px-3 py-1.5 text-sm font-semibold"
                style:background={look.color}
                style:color={look.ink}
            >
                Add
            </button>
        </form>
    </WindowFrame>
{/if}

<EditBookmarkDialog
    bind:open={dialogOpen}
    heading={dialog.heading}
    title={dialog.title}
    url={dialog.url}
    onsave={dialog.save}
/>
