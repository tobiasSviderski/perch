<script lang="ts">
    // The folder window: a normal (non-modal) window over the desktop showing a
    // folder's contents as icons. Select several with Ctrl/Shift-click or by
    // dragging a box. Drag to reorder, onto a subfolder or a name in the path to
    // move there, or out of the window onto the desktop to take them out.
    import { untrack } from "svelte";
    import { SvelteSet } from "svelte/reactivity";
    import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
    import DesktopIcon from "./DesktopIcon.svelte";
    import * as ContextMenu from "$lib/components/ui/context-menu/index.js";
    import EditBookmarkDialog from "$lib/components/sidebar/EditBookmarkDialog.svelte";
    import { bookmarks, dragState, draggedIds, clearDrag } from "$lib/bookmarks/store.svelte";
    import { indexTree } from "$lib/bookmarks/view";
    import { moveBookmark, type Where } from "$lib/bookmarks/dnd";
    import { moveNode, updateNode, deleteNode, createFolder } from "$lib/bookmarks/api";
    import { recordAsOne } from "$lib/bookmarks/history.svelte";
    import { refreshIcon } from "$lib/icons.svelte";
    import { currentSpace, saveItem } from "$lib/spaces.svelte";
    import { moveOutToDesktop, moveIntoFolder, nameFor, rememberSpace, takeOffDesktop } from "$lib/desktop/actions";
    import { ICON_SIZES } from "$lib/desktop/grid";
    import { settings } from "$lib/settings.svelte";
    import {
        findWindow,
        closeWindow,
        isFront,
    } from "$lib/windows.svelte";
    import type { WindowProps } from "$lib/kinds/types";
    import WindowFrame from "./WindowFrame.svelte";
    import FolderLookMenu from "$lib/components/kinds/FolderLookMenu.svelte";
    import TurnIntoMenu from "$lib/components/kinds/TurnIntoMenu.svelte";
    import { kindOf } from "$lib/kinds/registry";

    type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;

    // The Folder kind's window form. Which folder, and where the window sits,
    // come from its entry in the window list.
    let { winId }: WindowProps = $props();

    const ws = $derived(findWindow(winId));

    // The folders opened inside this window, starting with its own.
    let path = $state<string[]>(untrack(() => [findWindow(winId)?.target ?? ""]));

    const index = $derived(indexTree(bookmarks.roots));

    // The collection this window shows, and its kind (Session adds "Open all").
    const rootNode = $derived(index.get(ws?.target ?? ""));
    const rootKind = $derived(rootNode ? kindOf(rootNode) : null);
    const mainAction = $derived(rootKind?.actions?.[0] ?? null);
    const current = $derived(index.get(path.at(-1) ?? ""));
    const children = $derived(
        (current?.children ?? []).filter((c) => c.url || c.children),
    );

    const size = $derived(ICON_SIZES[settings.iconSize]);

    let win = $state<HTMLElement | null>(null);
    let list = $state<HTMLElement | null>(null);

    function close() {
        closeWindow(winId);
    }

    function label(ids: string[]) {
        return nameFor(ids, (id) => index.get(id)?.title);
    }

    async function attempt(work: () => Promise<unknown>) {
        try {
            await work();
        } catch (err) {
            console.warn("Firefox refused the change", err);
        }
    }

    // ---- Closing: Esc closes the window in front (clear a selection first) ----

    $effect(() => {
        function onKey(e: KeyboardEvent) {
            // Capture phase: runs before an open menu or dialog closes itself.
            if (e.key !== "Escape" || editOpen || !ws || !isFront(ws)) return;
            if (document.querySelector('[role="menu"], [role="dialog"][aria-modal="true"]')) return;
            if (selected.size) selected.clear();
            else close();
        }
        window.addEventListener("keydown", onKey, true);
        return () => window.removeEventListener("keydown", onKey, true);
    });

    // ---- Selection ----

    const selected = new SvelteSet<string>();
    let anchor: string | null = null;

    // Selected items in the order they appear in the folder.
    const picked = $derived(children.filter((c) => selected.has(c.id)));

    // Opening another folder starts a fresh selection.
    $effect(() => {
        void path;
        untrack(() => selected.clear());
    });

    function selectOnly(id: string) {
        selected.clear();
        selected.add(id);
        anchor = id;
    }

    // Ctrl-click toggles one, Shift-click selects a range, a plain click opens.
    function tileClick(e: MouseEvent, child: BookmarkNode) {
        if (e.ctrlKey || e.metaKey) {
            if (selected.has(child.id)) selected.delete(child.id);
            else selected.add(child.id);
            anchor = child.id;
        } else if (e.shiftKey && anchor) {
            const ids = children.map((c) => c.id);
            const [a = -1, b = -1] = [ids.indexOf(anchor), ids.indexOf(child.id)].sort((x, y) => x - y);
            if (a < 0) return selectOnly(child.id);
            selected.clear();
            ids.slice(a, b + 1).forEach((id) => selected.add(id));
        } else {
            selected.clear();
            return; // let the icon open as usual
        }
        e.preventDefault();
        e.stopPropagation();
    }

    // The selection box, in the list's own coordinates so it survives scrolling.
    let band = $state<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
    let bandKeep: string[] = [];

    function inList(e: PointerEvent) {
        const box = list!.getBoundingClientRect();
        return { x: e.clientX - box.left + list!.scrollLeft, y: e.clientY - box.top + list!.scrollTop };
    }

    const bandBox = $derived(
        band && {
            left: Math.min(band.x0, band.x1),
            top: Math.min(band.y0, band.y1),
            width: Math.abs(band.x1 - band.x0),
            height: Math.abs(band.y1 - band.y0),
        },
    );

    function bandStart(e: PointerEvent) {
        if (!list || e.button !== 0 || (e.target as Element).closest("[data-tile]")) return;
        e.preventDefault();
        list.setPointerCapture(e.pointerId);
        bandKeep = e.ctrlKey || e.metaKey || e.shiftKey ? [...selected] : [];
        selected.clear();
        bandKeep.forEach((id) => selected.add(id));
        const p = inList(e);
        band = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
    }

    function bandMove(e: PointerEvent) {
        if (!band || !list) return;
        // Scroll when the box reaches the top or bottom edge.
        const box = list.getBoundingClientRect();
        if (e.clientY > box.bottom - 24) list.scrollTop += 12;
        else if (e.clientY < box.top + 24) list.scrollTop -= 12;

        const p = inList(e);
        band = { ...band, x1: p.x, y1: p.y };
        const r = bandBox!;
        selected.clear();
        bandKeep.forEach((id) => selected.add(id));
        for (const tile of list.querySelectorAll<HTMLElement>("[data-tile]")) {
            const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = tile;
            if (x < r.left + r.width && x + w > r.left && y < r.top + r.height && y + h > r.top) {
                selected.add(tile.dataset.tile!);
            }
        }
    }

    function bandEnd() {
        band = null;
    }

    // ---- Right-click menu ----

    // Right-click on an unselected item selects just that one; on empty space, nothing.
    let menuFor = $state<"items" | "empty">("empty");

    let editOpen = $state(false);
    let edit = $state({
        heading: "",
        title: "",
        url: null as string | null,
        save: (_title: string, _url?: string | null) => {},
    });

    function startEdit(node: BookmarkNode) {
        edit = {
            heading: node.children ? "Rename folder" : "Edit bookmark",
            title: node.title,
            url: node.children ? null : (node.url ?? ""),
            save: (title, url) =>
                attempt(() => updateNode(node, url == null ? { title } : { title, url })),
        };
        editOpen = true;
    }

    // An empty new folder here, or (with ids) a new folder holding those items.
    function startNewFolder(ids: string[] = []) {
        const parent = current;
        if (!parent) return;
        edit = {
            heading: ids.length ? `New folder with ${label(ids)}` : "New folder",
            title: "New folder",
            url: null,
            save: (title) =>
                attempt(() =>
                    recordAsOne(`Made folder "${title || "New folder"}"`, async () => {
                        const folder = await createFolder(parent.id, title || "New folder");
                        for (const id of ids) await moveNode(id, { parentId: folder.id });
                    }),
                ),
        };
        editOpen = true;
    }

    function removeAll(nodes: BookmarkNode[]) {
        const inside = nodes.reduce((n, node) => n + (node.children?.length ?? 0), 0);
        if (nodes.length > 1 || inside) {
            const what = nodes.length > 1 ? `${nodes.length} items` : `"${nodes[0]!.title}" and its ${inside} items`;
            if (!confirm(`Delete ${what}?`)) return;
        }
        attempt(() =>
            recordAsOne(`Deleted ${label(nodes.map((n) => n.id))}`, async () => {
                for (const node of nodes) await deleteNode(node);
            }),
        );
    }

    function toDesktop(ids: string[]) {
        attempt(() => moveOutToDesktop(ids, `Moved ${label(ids)} to the desktop`));
    }

    // ---- Dragging ----

    let drop = $state<{ id: string; where: Where } | null>(null);
    let dropCrumb = $state<string | null>(null);
    let dragging = $state(false);
    // True while a drag from this window is outside it: the window fades and
    // lets the drag through, so every desktop cell can take the drop.
    let outside = $state(false);

    // Left or right edge of a tile: before or after it. Middle of a folder: into it.
    function whereOnTile(e: DragEvent, tile: HTMLElement, folder: boolean): Where {
        const { left, width } = tile.getBoundingClientRect();
        const x = (e.clientX - left) / width;
        if (folder && x > 0.25 && x < 0.75) return "inside";
        return x < 0.5 ? "before" : "after";
    }

    function lineFor(id: string) {
        if (drop?.id !== id) return undefined;
        if (drop.where === "before") return "inset 3px 0 0 var(--primary)";
        if (drop.where === "after") return "inset -3px 0 0 var(--primary)";
        return undefined;
    }

    function onAnyDragOver(e: DragEvent) {
        if (!win) return;
        const r = win.getBoundingClientRect();
        outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    }

    // A small "3 items" label to drag instead of a single icon.
    function countImage(e: DragEvent, count: number) {
        const ghost = document.createElement("div");
        ghost.textContent = `${count} items`;
        ghost.style.cssText =
            "position:fixed;top:-100px;left:0;padding:6px 12px;border-radius:9999px;" +
            "background:#222;color:#fff;font:600 13px system-ui";
        document.body.appendChild(ghost);
        e.dataTransfer?.setDragImage(ghost, 12, 12);
        setTimeout(() => ghost.remove());
    }

    function startDrag(e: DragEvent, child: BookmarkNode) {
        if (!selected.has(child.id)) selectOnly(child.id);
        const ids = picked.map((c) => c.id);
        dragState.id = ids[0] ?? null;
        dragState.ids = ids;
        dragState.fromFolder = true;
        if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = "move";
            if (!e.dataTransfer.types.length) e.dataTransfer.setData("text/plain", child.title);
            if (ids.length > 1) countImage(e, ids.length);
        }
        dragging = true;
        window.addEventListener("dragover", onAnyDragOver, true);
    }

    function endDrag() {
        dragging = false;
        outside = false;
        drop = null;
        dropCrumb = null;
        clearDrag();
        window.removeEventListener("dragover", onAnyDragOver, true);
    }

    // Takes the dragged ids and finishes the drag. `desk` is true for desktop icons.
    let desk = false;
    function takeDrag() {
        const ids = draggedIds();
        desk = dragState.fromDesktop;
        endDrag();
        return ids;
    }

    function tileOver(e: DragEvent, child: BookmarkNode) {
        if (!dragState.id || draggedIds().includes(child.id)) return;
        e.preventDefault();
        e.stopPropagation();
        drop = { id: child.id, where: whereOnTile(e, e.currentTarget as HTMLElement, !!child.children) };
    }

    function tileDrop(e: DragEvent, child: BookmarkNode) {
        e.preventDefault();
        e.stopPropagation();
        const where = drop?.where;
        const ids = takeDrag().filter((id) => id !== child.id);
        if (!where || !ids.length) return;
        if (where === "inside") {
            attempt(() => moveIntoFolder(ids, child.id, `Moved ${label(ids)}`, desk));
            return;
        }
        // Each lands next to the target, so keep their order: before → in order, after → reversed.
        const order = where === "after" ? [...ids].reverse() : ids;
        const fromDesktop = desk;
        attempt(() =>
            recordAsOne(`Moved ${label(ids)}`, async () => {
                if (fromDesktop) rememberSpace();
                for (const id of order) {
                    const [target] = await browser.bookmarks.get(child.id);
                    await moveBookmark(id, target ?? child, where);
                    if (fromDesktop) takeOffDesktop(id);
                }
            }),
        );
    }

    // Dropping on empty space in the window puts them at the end of this folder.
    function gridDrop(e: DragEvent) {
        e.preventDefault();
        const ids = takeDrag();
        if (ids.length && current) attempt(() => moveIntoFolder(ids, current.id, `Moved ${label(ids)}`, desk));
    }

    // Dropping on a name in the path moves them up into that folder.
    function crumbDrop(e: DragEvent, target: string) {
        e.preventDefault();
        const ids = takeDrag();
        if (ids.length) attempt(() => moveIntoFolder(ids, target, `Moved ${label(ids)}`, desk));
    }
</script>

<WindowFrame {winId} label={current?.title ?? "Folder"} faded={outside} bind:el={win}>
    {#snippet title()}
        {#each path as id, i (id)}
            {#if i > 0}<ChevronRightIcon class="size-4 text-muted-foreground" />{/if}
            {#if i < path.length - 1}
                <button
                    onclick={() => (path = path.slice(0, i + 1))}
                    ondragover={(e) => {
                        if (!dragState.id) return;
                        e.preventDefault();
                        dropCrumb = id;
                    }}
                    ondragleave={() => dropCrumb === id && (dropCrumb = null)}
                    ondrop={(e) => crumbDrop(e, id)}
                    class={dropCrumb === id
                        ? "rounded bg-accent px-1 text-foreground ring-2 ring-primary"
                        : "rounded px-1 text-muted-foreground hover:text-foreground hover:underline"}
                >
                    {index.get(id)?.title}
                </button>
            {:else}
                <span class="px-1">{index.get(id)?.title}</span>
            {/if}
        {/each}
    {/snippet}
    {#snippet extra()}
        {#if mainAction && rootNode}
            <button
                onclick={() => mainAction.run(rootNode)}
                class="rounded-lg px-3 py-1 text-sm font-semibold"
                style:background={rootKind?.color}
                style:color="#04202f"
            >
                {mainAction.label}
            </button>
        {/if}
        {#if picked.length > 1}
    <span class="text-sm text-muted-foreground">{picked.length} selected</span>
        {/if}
    {/snippet}

    <ContextMenu.Root>
        <ContextMenu.Trigger class="flex min-h-0 flex-1 flex-col">
            <div
                bind:this={list}
                role="list"
                aria-label={current?.title}
                class="relative grid min-h-0 flex-1 touch-none content-start overflow-y-auto select-none"
                style:grid-template-columns="repeat(auto-fill, minmax({size.column}px, 1fr))"
                style:grid-auto-rows="{size.row}px"
                onpointerdown={bandStart}
                onpointermove={bandMove}
                onpointerup={bandEnd}
                onpointercancel={bandEnd}
                oncontextmenu={(e) => {
                    if ((e.target as Element).closest("[data-tile]")) return;
                    selected.clear();
                    menuFor = "empty";
                }}
                ondragover={(e) => dragState.id && e.preventDefault()}
                ondrop={gridDrop}
            >
                {#each children as child (child.id)}
                    {@const isSelected = selected.has(child.id)}
                    <div
                        role="listitem"
                        data-tile={child.id}
                        class="min-w-0 rounded-xl p-1 transition-colors"
                        class:bg-accent={drop?.id === child.id && drop.where === "inside"}
                        style:background-color={isSelected ? "color-mix(in oklab, var(--primary) 18%, transparent)" : undefined}
                        style:outline={isSelected ? "1px solid color-mix(in oklab, var(--primary) 45%, transparent)" : undefined}
                        style:box-shadow={lineFor(child.id)}
                        draggable="true"
                        onclickcapture={(e) => tileClick(e, child)}
                        ondragstart={(e) => startDrag(e, child)}
                        ondragend={endDrag}
                        ondragover={(e) => tileOver(e, child)}
                        ondragleave={() => drop?.id === child.id && (drop = null)}
                        ondrop={(e) => tileDrop(e, child)}
                        oncontextmenu={() => {
                            if (!selected.has(child.id)) selectOnly(child.id);
                            menuFor = "items";
                        }}
                    >
                        <DesktopIcon
                            node={child}
                            onopenfolder={(f) => (path = [...path, f.id])}
                            dropTarget={drop?.id === child.id && drop.where === "inside"}
                        />
                    </div>
                {:else}
                    <p class="text-sm text-muted-foreground">This folder is empty.</p>
                {/each}

                {#if bandBox}
                    <div
                        class="pointer-events-none absolute rounded-sm border border-primary/60 bg-primary/10"
                        style:left="{bandBox.left}px"
                        style:top="{bandBox.top}px"
                        style:width="{bandBox.width}px"
                        style:height="{bandBox.height}px"
                    ></div>
                {/if}
            </div>
        </ContextMenu.Trigger>

        <ContextMenu.Content class="w-60">
            {#if menuFor === "items" && picked.length > 1}
                {@const ids = picked.map((c) => c.id)}
                <ContextMenu.Label class="text-muted-foreground">{picked.length} items</ContextMenu.Label>
                <ContextMenu.Item onSelect={() => startNewFolder(ids)}>New folder with these…</ContextMenu.Item>
                <ContextMenu.Item onSelect={() => toDesktop(ids)}>Move to desktop</ContextMenu.Item>
                <ContextMenu.Item onSelect={() => ids.forEach((id) => saveItem(id))}>
                    Save to {currentSpace().name}
                </ContextMenu.Item>
                <ContextMenu.Separator />
                <ContextMenu.Item class="text-destructive" onSelect={() => removeAll(picked)}>
                    Delete {picked.length} items
                </ContextMenu.Item>
            {:else if menuFor === "items" && picked.length === 1}
                {@const node = picked[0]!}
                {#if node.url}
                    <ContextMenu.Item onSelect={() => browser.tabs.create({ url: node.url })}>
                        Open in new tab
                    </ContextMenu.Item>
                    <ContextMenu.Item onSelect={() => browser.windows.create({ url: node.url })}>
                        Open in new window
                    </ContextMenu.Item>
                    <ContextMenu.Item onSelect={() => refreshIcon(node.url)}>Refresh icon</ContextMenu.Item>
                {:else}
                    <ContextMenu.Item onSelect={() => (path = [...path, node.id])}>Open folder</ContextMenu.Item>
                    {#each kindOf(node).actions ?? [] as action (action.label)}
                        <ContextMenu.Item onSelect={() => action.run(node)}>{action.label}</ContextMenu.Item>
                    {/each}
                    <FolderLookMenu id={node.id} />
                    <TurnIntoMenu id={node.id} />
                {/if}
                <ContextMenu.Separator />
                <ContextMenu.Item onSelect={() => toDesktop([node.id])}>Move to desktop</ContextMenu.Item>
                <ContextMenu.Item onSelect={() => saveItem(node.id)}>
                    Save to {currentSpace().name}
                </ContextMenu.Item>
                <ContextMenu.Separator />
                <ContextMenu.Item onSelect={() => startEdit(node)}>
                    {node.children ? "Rename…" : "Edit…"}
                </ContextMenu.Item>
                <ContextMenu.Item class="text-destructive" onSelect={() => removeAll([node])}>
                    Delete
                </ContextMenu.Item>
            {:else}
                <ContextMenu.Item onSelect={() => startNewFolder()}>New folder here</ContextMenu.Item>
            {/if}
        </ContextMenu.Content>
    </ContextMenu.Root>
</WindowFrame>

<EditBookmarkDialog
    bind:open={editOpen}
    heading={edit.heading}
    title={edit.title}
    url={edit.url}
    onsave={edit.save}
/>
