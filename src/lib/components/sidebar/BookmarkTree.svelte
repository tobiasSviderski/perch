<script lang="ts">
    // Settings
    import { settings } from "$lib/settings.svelte";
    import { viewNodes, splitMatch, matches } from "$lib/bookmarks/view";
    import { openFolders, newFolders, dragState, draggedIds, clearDrag } from "$lib/bookmarks/store.svelte";
    import { recordAsOne } from "$lib/bookmarks/history.svelte";
    import { rememberSpace, takeOffDesktop } from "$lib/desktop/actions";
    import { whereOnRow, moveBookmark, type Where } from "$lib/bookmarks/dnd";
    import { edgeScroll } from "$lib/autoscroll";

    import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
    import FolderIcon from "@lucide/svelte/icons/folder";
    import * as Collapsible from "$lib/components/ui/collapsible/index.js";

    import * as ContextMenu from "$lib/components/ui/context-menu/index.js";
    import EditBookmarkDialog from "./EditBookmarkDialog.svelte";
    import {
        updateNode,
        deleteNode,
        createFolder,
        sortFolder,
    } from "$lib/bookmarks/api";

    import BookmarkIcon from "./BookmarkIcon.svelte";
    import { refreshIcon } from "$lib/icons.svelte";

    import type { Snippet } from 'svelte';
    import { spaces, currentSpace } from "$lib/spaces.svelte";
    import MonitorIcon from "@lucide/svelte/icons/monitor";
    import { kindIdOf } from "$lib/kinds/collections.svelte";
    import { KIND_LOOKS } from "$lib/kinds/badges";
    import { lookOf } from "$lib/folderLooks.svelte";
    import { FOLDER_ICONS, type FolderIconName } from "$lib/kinds/folderIcons";

    type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;

    let {
        nodes,
        filtering = false,
        query = '', 
        reorder = true,
        menu,
        ondropitem,
        spaceDots = false,
        desktopMarks = false,
        onfocusfolder,
    }: {
        nodes: BookmarkNode[];
        filtering?: boolean;
        query?: string;
        reorder?: boolean;
        menu?: Snippet<[BookmarkNode]>;
        ondropitem?: (id: string, target: BookmarkNode, where: Where) => Promise<boolean>;
        // Library: a dot per space a bookmark or folder is saved in.
        spaceDots?: boolean;
        // Nest: a screen symbol on rows that are on this space's desktop.
        desktopMarks?: boolean;
        // Library: double-clicking a folder goes into it.
        onfocusfolder?: (node: BookmarkNode) => void;
    } = $props();

    const onDesktop = $derived(new Set(desktopMarks ? currentSpace().desktop.map((d) => d.target) : []));

    // A folder's symbol says what it is: a collection's kind, else the icon
    // chosen under Look, else a plain folder.
    function folderSymbol(id: string) {
        const kind = kindIdOf(id);
        if (kind !== "folder") return { Glyph: KIND_LOOKS[kind].Glyph, color: KIND_LOOKS[kind].color, label: KIND_LOOKS[kind].label };
        const look = lookOf(id);
        const own = look.style === "plain" ? FOLDER_ICONS[look.icon as FolderIconName] : null;
        return own ? { Glyph: own, color: look.color ?? undefined, label: "Folder" } : null;
    }

    // ---- Space dots ----
    // Which spaces save each bookmark or folder (in a group, Ungrouped or on
    // the desktop). Everything inside a saved folder inherits its dots.

    const savedIn = $derived.by(() => {
        const map = new Map<string, string[]>();
        if (!spaceDots) return map;
        for (const space of spaces.list) {
            const ids = new Set([
                ...space.ungrouped,
                ...space.desktop.map((d) => d.target),
            ]);
            for (const id of ids) map.set(id, [...(map.get(id) ?? []), space.id]);
        }
        return map;
    });

    // This row's dots: the spaces it is saved in itself, then those of the
    // folders around it. `own` tells the two apart (inherited ones are fainter).
    function dotsFor(node: BookmarkNode, inherited: string[]) {
        const own = savedIn.get(node.id) ?? [];
        return {
            all: [...new Set([...own, ...inherited])],
            own: new Set(own),
        };
    }

    let drop = $state<{ id: string; parentId?: string; where: Where } | null>(
        null,
    );
    let pendingOpen = $state<string | null>(null);

    // Folders opened by hovering during this drag. They close again after it,
    // except the ones leading to where the item was dropped, so the tree
    // doesn't stay long.
    let hoverOpened: string[] = [];

    async function closeHoverOpened(keepFrom?: string) {
        const opened = hoverOpened;
        hoverOpened = [];
        const keep = new Set<string>();
        let id = keepFrom;
        while (id) {
            keep.add(id);
            try {
                id = (await browser.bookmarks.get(id))[0]?.parentId;
            } catch {
                break;
            }
        }
        for (const f of opened) if (!keep.has(f)) openFolders.delete(f);
    }
    let openTimer: ReturnType<typeof setTimeout> | undefined;

    // Order logic

    const canReorder = $derived(
        reorder && settings.treeOrder === "custom" && !settings.foldersFirst,
    );

    // Drag and drop logic

    // While something is dragged: folders grow a little (easier to hit), the
    // row it would land next to opens a gap with a dashed slot (rows below
    // slide away), a folder it would go into lights up, and the dragged rows fade.
    const dragging = $derived(!!dragState.id);

    function rowState(node: BookmarkNode) {
        const here = drop?.id === node.id;
        return {
            gapBefore: here && drop?.where === "before",
            gapAfter: here && drop?.where === "after",
            inside: isDropFolder(node.id),
            faded: dragging && draggedIds().includes(node.id),
            filling: pendingOpen === node.id && !openFolders.has(node.id),
        };
    }

    // The open gap sits inside the row (as padding), so the pointer stays on
    // the same row while it opens and nothing flickers.
    const GAP = 28;
    const gapStyle = (r: ReturnType<typeof rowState>, side: "top" | "bottom") =>
        (side === "top" ? r.gapBefore : r.gapAfter) ? `${GAP}px` : undefined;

    const motion =
        "relative transition-[padding,background-color,opacity] duration-150 ease-out motion-reduce:transition-none";

    function isDropFolder(id: string) {
        if (!drop) return false;
        return (
            (drop.where === "inside" && drop.id === id) ||
            (drop.where === "parent" && drop.parentId === id)
        );
    }

    function dnd(node: BookmarkNode) {
        const folder = !!node.children;
        const isRoot = node.parentId === "root________";
        return {
            draggable: !isRoot,
            ondragstart: (e: DragEvent) => {
                clearDrag();
                dragState.id = node.id;
                if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
            },
            ondragend: () => {
                clearDrag();
                drop = null;
                closeHoverOpened(); // cancelled or dropped elsewhere
                clearTimeout(openTimer);
                pendingOpen = null;
            },
            ondragover: (e: DragEvent) => {
                if (!dragState.id) return;
                edgeScroll(e);
                if (draggedIds().includes(node.id)) return;
                const row = e.currentTarget as HTMLElement;
                const here = drop?.id === node.id ? drop.where : null;
                const inset = {
                    top: here === "before" ? GAP : 0,
                    bottom: here === "after" ? GAP : 0,
                };
                // Over the open gap itself: keep it as it is.
                const box = row.getBoundingClientRect();
                if (
                    (inset.top && e.clientY < box.top + inset.top) ||
                    (inset.bottom && e.clientY > box.bottom - inset.bottom)
                ) {
                    e.preventDefault();
                    return;
                }
                const where = isRoot
                    ? "inside"
                    : whereOnRow(e, row, folder, canReorder, inset);
                if (!where) {
                    if (drop) drop = null;
                    return;
                }
                e.preventDefault();
                // Only a real change re-draws the tree (dragover fires constantly).
                if (here !== where)
                    drop = { id: node.id, parentId: node.parentId, where };
                if (
                    folder &&
                    where === "inside" &&
                    !openFolders.has(node.id) &&
                    pendingOpen !== node.id
                ) {
                    clearTimeout(openTimer);
                    pendingOpen = node.id;
                    openTimer = setTimeout(() => {
                        openFolders.add(node.id);
                        hoverOpened.push(node.id);
                        pendingOpen = null;
                    }, 600);
                }
            },
            ondragleave: (e: DragEvent) => {
                // Moving onto the row's own icon or text is not leaving it.
                const to = e.relatedTarget as Node | null;
                if (to && (e.currentTarget as HTMLElement).contains(to)) return;
                clearTimeout(openTimer);
                pendingOpen = null;
                if (drop?.id === node.id) drop = null;
            },
            ondrop: async (e: DragEvent) => {
                e.preventDefault();
                e.stopPropagation();
                const ids = draggedIds().filter((id) => id !== node.id);
                const fromDesktop = dragState.fromDesktop;
                const target = drop;
                clearDrag();
                drop = null;
                // Keep open the way to where it landed; close the other hover-opened folders.
                closeHoverOpened(target?.where === "inside" ? target.id : target?.parentId);
                if (!ids.length || !target) return;
                // Each lands next to the target, so keep their order: after → reversed.
                const order = target.where === "after" ? [...ids].reverse() : ids;
                const label = ids.length === 1 ? "Moved bookmark" : `Moved ${ids.length} items`;
                try {
                    await recordAsOne(label, async () => {
                        if (fromDesktop) rememberSpace();
                        for (const id of order) {
                            if (ondropitem && (await ondropitem(id, node, target.where))) continue;
                            const [fresh] = await browser.bookmarks.get(node.id);
                            await moveBookmark(id, fresh ?? node, target.where);
                            // A desktop icon moved into a folder now lives there.
                            if (fromDesktop) takeOffDesktop(id);
                        }
                    });
                } catch (err) {
                    console.warn("Firefox refused the move", err);
                }
            },
            oncontextmenu: () => (menuNode = node),
        };
    }

    // Context menu logic
    let menuNode = $state<BookmarkNode | null>(null);
    let editOpen = $state(false);
    let edit = $state<{
        heading: string;
        title: string;
        url: string | null;
        save: (title: string, url?: string) => void;
    } | null>(null);

    function startEdit(node: BookmarkNode) {
        edit = {
            heading: node.children ? "Rename folder" : "Edit bookmark",
            title: node.title,
            url: node.children ? null : (node.url ?? ""),
            save: (title, url) =>
                updateNode(
                    node,
                    url === undefined ? { title } : { title, url },
                ),
        };
        editOpen = true;
    }

    function startNewFolder(parent: BookmarkNode) {
        edit = {
            heading: "New folder",
            title: "New folder",
            url: null,
            save: async (title: string) => {
                const folder = await createFolder(
                    parent.id,
                    title || "New folder",
                );
                newFolders.add(folder.id);
                openFolders.add(parent.id);
            },
        };
        editOpen = true;
    }

    async function remove(node: BookmarkNode) {
        const count = node.children?.length ?? 0;
        if (
            count &&
            !confirm(`Delete "${node.title}" and its ${count} bookmarks?`)
        )
            return;
        await deleteNode(node);
    }

    async function sortForGood(node: BookmarkNode) {
        if (
            !confirm(
                `Sort "${node.title}" A to Z? This changes the order in Firefox too.`,
            )
        )
            return;
        await sortFolder(node);
    }

    function openBookmark(e: MouseEvent, url: string) {
        if (settings.openIn === 'same') return;
        if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        browser.tabs.create({ url, active: settings.openIn === 'new' });
    }
</script>

{#snippet label(title: string)}
    {#each splitMatch(title, query) as part}
        {#if part.match}
            <mark class="rounded-sm bg-primary/25 text-foreground">
                {part.text}
            </mark>
        {:else}
            {part.text}
        {/if}
    {/each}
{/snippet}

{#snippet onDesktopMark(id: string)}
    {#if onDesktop.has(id)}
        <span class="shrink-0 pl-1.5 text-muted-foreground" title="On the desktop">
            <MonitorIcon class="size-3.5" />
        </span>
    {/if}
{/snippet}

{#snippet dots(d: { all: string[]; own: Set<string> })}
    {#if d.all.length}
        {@const named = d.all.map((id) => spaces.list.find((x) => x.id === id)).filter((x) => !!x)}
        <span
            class="ml-auto flex shrink-0 items-center gap-0.5 pl-2"
            title="Saved in {named.map((x) => x.name).join(', ')}"
        >
            {#each named as space (space.id)}
                <span
                    class="size-2 rounded-full"
                    class:opacity-50={!d.own.has(space.id)}
                    style:background={space.color}
                ></span>
            {/each}
        </span>
    {/if}
{/snippet}

{#snippet dropSlot(r: ReturnType<typeof rowState>)}
    {#if r.gapBefore || r.gapAfter}
        <!-- where the dragged item will land -->
        <span
            class="pointer-events-none absolute inset-x-1 h-5 rounded border-2 border-dashed border-primary/60 bg-primary/5"
            style:top={r.gapBefore ? "0.25rem" : undefined}
            style:bottom={r.gapAfter ? "0.25rem" : undefined}
        ></span>
    {/if}
    {#if r.filling}
        <!-- fills up, then the folder opens -->
        <span class="pointer-events-none absolute bottom-0 left-1 h-0.5 rounded bg-primary" style:animation="perch-fill 600ms linear forwards"></span>
    {/if}
{/snippet}

{#snippet treeItem(node: BookmarkNode, inherited: string[])}
    {@const d = dotsFor(node, inherited)}
    {@const symbol = node.children ? folderSymbol(node.id) : null}
    {@const r = rowState(node)}
    {#if node.children}
        <Collapsible.Root
            open={filtering || openFolders.has(node.id)}
            onOpenChange={(o) =>
                o ? openFolders.add(node.id) : openFolders.delete(node.id)}
        >
            <Collapsible.Trigger>
                {#snippet child({ props })}
                    <button
                        {...props}
                        {...dnd(node)}
                        ondblclick={() => onfocusfolder?.(node)}
                        class="group flex w-full items-center gap-1.5 rounded px-1.5 py-0.5 text-left text-sm hover:bg-accent {motion}"
                        class:min-h-8={dragging}
                        style:padding-top={gapStyle(r, "top")}
                        style:padding-bottom={gapStyle(r, "bottom")}
                        class:opacity-40={r.faded}
                        style:background-color={r.inside ? "color-mix(in oklab, var(--primary) 18%, transparent)" : undefined}
                        style:box-shadow={r.inside ? "inset 0 0 0 1px var(--primary)" : undefined}
                    >
                        {@render dropSlot(r)}
                        <ChevronRightIcon
                            class="size-3.5 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-90"
                        />
                        {#if symbol}
                            <span class="grid shrink-0 place-items-center" title={symbol.label}>
                                <symbol.Glyph size={14} color={symbol.color ?? "currentColor"} />
                            </span>
                        {:else}
                            <FolderIcon
                                class="size-3.5 shrink-0 text-muted-foreground"
                            />
                        {/if}
                        <span class="truncate">{@render label(node.title)}</span>
                        {@render onDesktopMark(node.id)}
                        {@render dots(d)}
                    </button>
                {/snippet}
            </Collapsible.Trigger>
            <Collapsible.Content
                class={isDropFolder(node.id)
                    ? "ml-3 border-l border-primary pl-1.5"
                    : "ml-3 border-l pl-1.5"}
            >
                {#each viewNodes(node.children, settings, newFolders) as child (child.id)}
                    {@render treeItem(child, d.all)}
                {/each}
            </Collapsible.Content>
        </Collapsible.Root>
    {:else if node.url}
        <a
            href={node.url}
            title={node.title}
            {...dnd(node)}
            class="flex items-center gap-1.5 rounded py-0.5 pr-1.5 pl-6.5 text-sm hover:bg-accent {motion}"
            style:padding-top={gapStyle(r, "top")}
            style:padding-bottom={gapStyle(r, "bottom")}
            class:opacity-40={r.faded}
            onclick={(e) => openBookmark(e, node.url!)}
        >
            {@render dropSlot(r)}
            <BookmarkIcon url={node.url} title={node.title} />
            <span class="truncate">{@render label(node.title)}</span>
            {#if filtering && !matches(node.title, query)}
                <span
                    class="ml-auto shrink-0 pl-2 text-xs text-muted-foreground"
                >
                    in address
                </span>
            {/if}
            {@render onDesktopMark(node.id)}
            {@render dots(d)}
        </a>
    {/if}
{/snippet}

<ContextMenu.Root>
    <ContextMenu.Trigger class="block">
        <div class="flex flex-col">
            {#each nodes as node (node.id)}
                {@render treeItem(node, [])}
            {/each}
        </div>
    </ContextMenu.Trigger>

    <ContextMenu.Content class="w-52">
        {#if menuNode}
            {@const node = menuNode}
            {@const isRoot = node.parentId === "root________"}

            {#if menu}
                {@render menu(node)}
            {/if}

            {#if node.url}
                <ContextMenu.Item
                    onSelect={() => browser.tabs.create({ url: node.url })}
                >
                    Open in new tab
                </ContextMenu.Item>
                <ContextMenu.Item
                    onSelect={() => browser.windows.create({ url: node.url })}
                >
                    Open in new window
                </ContextMenu.Item>
                <ContextMenu.Item onSelect={() => refreshIcon(node.url)}>Refresh icon</ContextMenu.Item>
                <ContextMenu.Separator />
            {/if}

            {#if node.children}
                <ContextMenu.Item onSelect={() => startNewFolder(node)}>
                    New folder
                </ContextMenu.Item>
                <ContextMenu.Item onSelect={() => sortForGood(node)}>
                    Sort A to Z
                </ContextMenu.Item>
            {/if}

            {#if !isRoot}
                {#if node.children}<ContextMenu.Separator />{/if}
                <ContextMenu.Item onSelect={() => startEdit(node)}>
                    {node.children ? "Rename…" : "Edit…"}
                </ContextMenu.Item>
                <ContextMenu.Item
                    class="text-destructive"
                    onSelect={() => remove(node)}
                >
                    Delete
                </ContextMenu.Item>
            {/if}
        {/if}
    </ContextMenu.Content>
</ContextMenu.Root>

{#if edit}
    <EditBookmarkDialog
        bind:open={editOpen}
        heading={edit.heading}
        title={edit.title}
        url={edit.url}
        onsave={edit.save}
    />
{/if}
