<script lang="ts">
    // Library mode: the full bookmark tree with its filter and view options.
    import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
    import ArrowDownAZIcon from "@lucide/svelte/icons/arrow-down-a-z";
    import ChevronsUpDownIcon from "@lucide/svelte/icons/chevrons-up-down";
    import ChevronsDownUpIcon from "@lucide/svelte/icons/chevrons-down-up";
    import SearchIcon from "@lucide/svelte/icons/search";
    import {
        settings,
        saveSettings,
        type TreeOrder,
    } from "$lib/settings.svelte";
    import {
        openFolders,
        treeState,
        saveOpenFolders,
        dragState,
    } from "$lib/bookmarks/store.svelte";
    import TrayButton from "./TrayButton.svelte";
    import { allFolderIds, filterTree, indexTree } from "$lib/bookmarks/view";
    import { kindIdOf } from "$lib/kinds/collections.svelte";
    import { draggedIds, clearDrag } from "$lib/bookmarks/store.svelte";
    import { moveNode } from "$lib/bookmarks/api";
    import { recordAsOne } from "$lib/bookmarks/history.svelte";
    import { rememberSpace, takeOffDesktop } from "$lib/desktop/actions";
    import LibraryBigIcon from "@lucide/svelte/icons/library-big";
    import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
    import BookmarkTree from "./BookmarkTree.svelte";
    import * as ContextMenu from "$lib/components/ui/context-menu/index.js";
    import { spaces, currentSpace, saveItem } from "$lib/spaces.svelte";

    type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;

    let { nodes }: { nodes: Browser.bookmarks.BookmarkTreeNode[] } = $props();

    // ---- Going into a folder ----
    // Like a file explorer: double-click a folder to see only what's inside,
    // with the path above. Expand, collapse and the filter work inside it.

    const FOCUS_KEY = "libraryFocus";
    let focusId = $state<string | null>(null);
    browser.storage.local.get(FOCUS_KEY).then((s) => (focusId = (s[FOCUS_KEY] as string | null) ?? null));

    function goTo(id: string | null) {
        focusId = id;
        filter = "";
        browser.storage.local.set({ [FOCUS_KEY]: id });
    }

    const index = $derived(indexTree(nodes));
    const focus = $derived(focusId ? index.get(focusId) : undefined);
    // Firefox's own top folders can't be removed; the empty ones are hidden.
    const base = $derived(
        withoutCollections(focus?.children ?? nodes.filter((n) => !(n.children && n.children.length === 0))),
    );

    // Settings › Bookmarks can keep collections to the Nest only.
    function withoutCollections(list: BookmarkNode[]): BookmarkNode[] {
        if (settings.collectionsInLibrary) return list;
        return list
            .filter((n) => !(n.children && kindIdOf(n.id) !== "folder"))
            .map((n) => (n.children ? { ...n, children: withoutCollections(n.children) } : n));
    }
    // The path from the top down to the folder you're in.
    const trail = $derived.by(() => {
        const out: BookmarkNode[] = [];
        let n = focus;
        while (n && n.id !== "root________") {
            out.unshift(n);
            n = n.parentId ? index.get(n.parentId) : undefined;
        }
        return out;
    });

    function expandAll() {
        for (const id of allFolderIds(base)) openFolders.add(id);
    }

    function collapseAll() {
        if (!focus) return openFolders.clear();
        for (const id of allFolderIds(base)) openFolders.delete(id);
    }

    // The path while dragging: hold over a part to go up to it, drop on it to
    // move the item in.
    let crumbHold = $state<string | null>(null);
    let crumbTimer: ReturnType<typeof setTimeout> | undefined;

    function crumbOver(e: DragEvent, id: string | null) {
        if (!dragState.id) return;
        e.preventDefault();
        const key = id ?? "";
        if (crumbHold === key) return;
        clearTimeout(crumbTimer);
        crumbHold = key;
        crumbTimer = setTimeout(() => {
            goTo(id);
            crumbHold = null;
        }, 600);
    }

    function crumbLeave(e: DragEvent) {
        const to = e.relatedTarget as Node | null;
        if (to && (e.currentTarget as HTMLElement).contains(to)) return;
        clearTimeout(crumbTimer);
        crumbHold = null;
    }

    async function crumbDrop(e: DragEvent, id: string | null) {
        e.preventDefault();
        clearTimeout(crumbTimer);
        crumbHold = null;
        const ids = draggedIds().filter((x) => x !== id);
        const fromDesktop = dragState.fromDesktop;
        clearDrag();
        if (!id || !ids.length) return; // the top of the Library holds no bookmarks
        const name = index.get(id)?.title ?? "folder";
        try {
            await recordAsOne(ids.length === 1 ? `Moved into ${name}` : `Moved ${ids.length} items into ${name}`, async () => {
                if (fromDesktop) rememberSpace();
                for (const x of ids) {
                    await moveNode(x, { parentId: id });
                    if (fromDesktop) takeOffDesktop(x);
                }
            });
        } catch (err) {
            console.warn("Firefox refused the move", err);
        }
    }

    $effect(() => {
        if (!treeState.loaded) return;
        saveOpenFolders([...openFolders]);
    });

    // While dragging, holding the item over Expand all / Collapse all for a
    // moment does it, so a long tree can be folded without letting go.
    let holding = $state<"expand" | "collapse" | null>(null);
    let holdTimer: ReturnType<typeof setTimeout> | undefined;

    function holdOver(e: DragEvent, which: "expand" | "collapse") {
        if (!dragState.id) return;
        e.preventDefault(); // keeps the drag alive over the button
        if (e.dataTransfer) e.dataTransfer.dropEffect = "none";
        if (holding === which) return;
        clearTimeout(holdTimer);
        holding = which;
        holdTimer = setTimeout(() => {
            if (which === "expand") expandAll();
            else collapseAll();
            holding = null;
        }, 500);
    }

    function holdStop(e?: DragEvent) {
        // Moving onto the button's own icon is not leaving it.
        const to = e?.relatedTarget as Node | null;
        if (e?.type === "dragleave" && to && (e.currentTarget as HTMLElement).contains(to)) return;
        clearTimeout(holdTimer);
        holding = null;
    }

    let filter = $state("");
    const shown = $derived(filterTree(base, filter));
    const filtering = $derived(filter.trim() !== "");
</script>

{#snippet holdBar(on: boolean)}
    {#if on}
        <!-- fills while held; the button acts when it's full -->
        <span class="pointer-events-none absolute bottom-0 left-1 h-0.5 rounded bg-primary" style:animation="perch-fill 500ms linear forwards"></span>
    {/if}
{/snippet}

{#snippet crumb(id: string | null, last: boolean)}
    {@const key = id ?? ""}
    <button
        onclick={() => goTo(id)}
        ondragover={(e) => crumbOver(e, id)}
        ondragleave={crumbLeave}
        ondrop={(e) => crumbDrop(e, id)}
        class="relative flex max-w-40 min-w-0 shrink items-center gap-1 rounded px-1.5 py-0.5 hover:bg-accent"
        class:font-medium={last}
        class:text-foreground={last}
        style:background-color={crumbHold === key ? "color-mix(in oklab, var(--primary) 18%, transparent)" : undefined}
        title={id ? `Go to ${index.get(id)?.title}. While dragging: hold here to go up, or drop to move it in.` : "The whole Library"}
    >
        {#if id}
            <span class="truncate">{index.get(id)?.title || "Untitled"}</span>
        {:else}
            <LibraryBigIcon class="size-3.5 shrink-0" />
        {/if}
        {@render holdBar(crumbHold === key)}
    </button>
{/snippet}

{#snippet libraryMenu(node: BookmarkNode)}
    {#if node.children && node.id !== focusId}
        <ContextMenu.Item onSelect={() => goTo(node.id)}>Go into this folder</ContextMenu.Item>
        <ContextMenu.Separator />
    {/if}
    {#if node.parentId !== 'root________'}
        <ContextMenu.Item onSelect={() => saveItem(node.id)}>
            Save to {currentSpace().name}
        </ContextMenu.Item>
        {#if spaces.list.length > 1}
            <ContextMenu.Sub>
                <ContextMenu.SubTrigger>Save to space</ContextMenu.SubTrigger>
                <ContextMenu.SubContent class="w-48">
                    {#each spaces.list as s (s.id)}
                        <ContextMenu.Item onSelect={() => saveItem(node.id, s.id)}>
                            <span class="mr-2 size-2.5 rounded-full" style:background={s.color}></span>
                            {s.name}
                        </ContextMenu.Item>
                    {/each}
                </ContextMenu.SubContent>
            </ContextMenu.Sub>
        {/if}
        <ContextMenu.Separator />
    {/if}
{/snippet}

<div class="flex h-full min-h-0 flex-col">
    <div class="p-2 pb-0">
        <label
            class="mb-2 flex items-center gap-2 rounded border bg-background px-2 py-1 text-sm"
        >
            <SearchIcon class="size-3.5 shrink-0 text-muted-foreground" />
            <input
                bind:value={filter}
                onkeydown={(e) => e.key === "Escape" && (filter = "")}
                placeholder={focus ? `Filter in ${focus.title || "this folder"}` : "Filter bookmarks"}
                aria-label="Filter bookmarks"
                class="min-w-0 flex-1 bg-transparent outline-none"
            />
        </label>
        <div class="mb-2 flex items-center gap-1 border-b pb-2">
            <DropdownMenu.Root>
                <DropdownMenu.Trigger
                    class="flex items-center gap-1.5 rounded px-2 py-1 text-sm hover:bg-accent"
                    title="View options"
                >
                    <ArrowDownAZIcon class="size-3.5" />
                    {settings.treeOrder === "az" ? "A to Z" : "Custom"}
                </DropdownMenu.Trigger>

                <DropdownMenu.Content class="w-56" align="start">
                    <DropdownMenu.Label>Order</DropdownMenu.Label>
                    <DropdownMenu.RadioGroup
                        value={settings.treeOrder}
                        onValueChange={(v) => {
                            settings.treeOrder = v as TreeOrder;
                            saveSettings();
                        }}
                    >
                        <DropdownMenu.RadioItem value="custom">
                            Custom (Firefox order)
                        </DropdownMenu.RadioItem>
                        <DropdownMenu.RadioItem value="az">
                            A to Z
                        </DropdownMenu.RadioItem>
                    </DropdownMenu.RadioGroup>

                    <DropdownMenu.Separator />
                    <DropdownMenu.Label>Group</DropdownMenu.Label>
                    <DropdownMenu.CheckboxItem
                        checked={settings.foldersFirst}
                        onCheckedChange={(c: boolean) => {
                            settings.foldersFirst = c;
                            saveSettings();
                        }}
                    >
                        Folders first
                    </DropdownMenu.CheckboxItem>
                    <DropdownMenu.CheckboxItem
                        checked={settings.hideEmptyFolders}
                        onCheckedChange={(c: boolean) => {
                            settings.hideEmptyFolders = c;
                            saveSettings();
                        }}
                    >
                        Hide empty folders
                    </DropdownMenu.CheckboxItem>
                </DropdownMenu.Content>
            </DropdownMenu.Root>

            <span class="flex-1"></span>

            <TrayButton />
            <button
                onclick={expandAll}
                ondragover={(e) => holdOver(e, "expand")}
                ondragleave={holdStop}
                ondrop={holdStop}
                class="relative rounded p-1 hover:bg-accent"
                class:bg-accent={holding === "expand"}
                aria-label="Expand all"
                title="Expand all (or hold a dragged item here)"
            >
                <ChevronsUpDownIcon class="size-4" />
                {@render holdBar(holding === "expand")}
            </button>
            <button
                onclick={collapseAll}
                ondragover={(e) => holdOver(e, "collapse")}
                ondragleave={holdStop}
                ondrop={holdStop}
                class="relative rounded p-1 hover:bg-accent"
                class:bg-accent={holding === "collapse"}
                aria-label="Collapse all"
                title="Collapse all (or hold a dragged item here)"
            >
                <ChevronsDownUpIcon class="size-4" />
                {@render holdBar(holding === "collapse")}
            </button>
        </div>
    </div>
    {#if trail.length}
        <!-- Where you are: click a part to go up; Library goes back to the top -->
        <nav class="flex min-w-0 items-center gap-0.5 px-2 pb-1 text-xs text-muted-foreground" aria-label="Folder path">
            {@render crumb(null, false)}
            {#each trail as n, i (n.id)}
                <ChevronRightIcon class="size-3 shrink-0" />
                {@render crumb(n.id, i === trail.length - 1)}
            {/each}
        </nav>
    {/if}
    <div class="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {#if focus && !filtering && shown.length === 0}
            <p class="px-2 py-4 text-sm text-muted-foreground">This folder is empty.</p>
        {:else if filtering && shown.length === 0}
            <p class="px-2 py-4 text-sm text-muted-foreground">
                No bookmarks match "{filter}".
            </p>
        {:else}
            <BookmarkTree
                nodes={shown}
                {filtering}
                query={filter}
                menu={libraryMenu}
                spaceDots
                onfocusfolder={(n) => goTo(n.id)}
            />
        {/if}
    </div>
</div>
