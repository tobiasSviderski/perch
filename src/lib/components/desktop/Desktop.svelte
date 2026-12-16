<script lang="ts">
    // The desktop: icons and widgets on a snap grid. Select several with
    // Ctrl/Shift-click or by dragging a box over empty space, then drag them
    // together, into a folder, or right-click them. Widgets span several cells
    // and move by the grip at their top.
    import { SvelteSet } from "svelte/reactivity";
    import { scale, fade } from "svelte/transition";
    import { edgeScroll } from "$lib/autoscroll";
    import DesktopIcon from "./DesktopIcon.svelte";
    import { kindOf } from "$lib/kinds/registry";
    import { windows, launch, closeMissing, TASKBAR_H } from "$lib/windows.svelte";
    import EditBookmarkDialog from "$lib/components/sidebar/EditBookmarkDialog.svelte";
    import * as ContextMenu from "$lib/components/ui/context-menu/index.js";
    import {
        settings,
        saveSettings,
        type IconSize,
    } from "$lib/settings.svelte";
    import {
        bookmarks,
        dragState,
        draggedIds,
        clearDrag,
    } from "$lib/bookmarks/store.svelte";
    import { indexTree } from "$lib/bookmarks/view";
    import { createFolder, moveNode } from "$lib/bookmarks/api";
    import { recordAsOne } from "$lib/bookmarks/history.svelte";
    import {
        currentSpace,
        moveOnDesktop,
        removeFromDesktop,
        setCells,
        type DesktopItem,
    } from "$lib/spaces.svelte";
    import { cellFromPoint, cellsOf, takenBy, freeSpot, ICON_SIZES } from "$lib/desktop/grid";
    import WidgetItem from "$lib/components/widgets/WidgetItem.svelte";
    import { WIDGETS, WIDGET_LIST } from "$lib/widgets/registry";
    import {
        placeAll,
        moveOutToDesktop,
        moveIntoFolder,
        takeOffDesktop,
        nameFor,
        rememberSpace,
        desktopChange,
        addWidgetToDesktop,
        resizeWidgetOnDesktop,
    } from "$lib/desktop/actions";
    import FolderLookMenu from "$lib/components/kinds/FolderLookMenu.svelte";
    import TurnIntoMenu from "$lib/components/kinds/TurnIntoMenu.svelte";
    import { openAdd } from "$lib/addDialog.svelte";

    const size = $derived(ICON_SIZES[settings.iconSize]);

    let grid = $state<HTMLDivElement | null>(null);

    // Items are placed by exact position (not CSS grid), so they can glide
    // between places. A cell's width follows the desktop's width.
    let gridWidth = $state(0);
    $effect(() => {
        if (!grid) return;
        const g = grid;
        const observer = new ResizeObserver(() => (gridWidth = g.clientWidth));
        observer.observe(g);
        return () => observer.disconnect();
    });

    // Short animations, none when the system asks for less motion.
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ms = (n: number) => (calm ? 0 : n);

    const index = $derived(indexTree(bookmarks.roots));
    const items = $derived(currentSpace().desktop);
    const columns = $derived(settings.gridColumns);
    // The rows share the visible height, so an empty desktop never scrolls.
    // If the screen is too short for the chosen number of rows at this icon
    // size, fewer rows are shown; the desktop only scrolls once icons go
    // below the last visible row.
    let visibleHeight = $state(0);
    $effect(() => {
        const scroller = grid?.closest<HTMLElement>(".overflow-y-auto");
        if (!scroller) return;
        const observer = new ResizeObserver(
            () => (visibleHeight = scroller.clientHeight),
        );
        observer.observe(scroller);
        return () => observer.disconnect();
    });
    // While the taskbar shows, the rows fit above it rather than under it.
    const usableHeight = $derived(
        Math.max(0, visibleHeight - (windows().length ? TASKBAR_H : 0)),
    );
    const fitRows = $derived(
        usableHeight
            ? Math.max(
                  1,
                  Math.min(
                      settings.gridRows,
                      Math.floor(usableHeight / size.row),
                  ),
              )
            : settings.gridRows,
    );
    const rowHeight = $derived(
        usableHeight
            ? Math.max(size.row, Math.floor(usableHeight / fitRows))
            : size.row,
    );
    const rows = $derived(
        Math.max(
            fitRows,
            ...items.map((i) => Math.floor(i.cell / columns) + (i.h ?? 1)),
        ),
    );
    // A window whose folder was deleted outside Perch closes itself.
    $effect(() => {
        if (bookmarks.roots.length) closeMissing((target) => index.has(target));
    });

    const rowOf = (cell: number) => Math.floor(cell / columns);
    const colOf = (cell: number) => cell % columns;
    const titleOf = (item: DesktopItem) =>
        item.widget ? (WIDGETS[item.widget]?.label ?? "Widget") : (index.get(item.target)?.title ?? "");

    // Where an item of w × h cells sits, in pixels.
    function box(cell: number, w = 1, h = 1) {
        const colW = gridWidth / columns;
        return {
            left: colOf(cell) * colW,
            top: rowOf(cell) * rowHeight,
            width: w * colW,
            height: h * rowHeight,
        };
    }

    // ---- Selection ----

    const selected = new SvelteSet<string>(); // desktop item ids
    const picked = $derived(items.filter((i) => selected.has(i.id)));

    function selectOnly(id: string) {
        selected.clear();
        selected.add(id);
    }

    // Ctrl- or Shift-click adds or removes an icon; a plain click opens it.
    function itemClick(e: MouseEvent, item: DesktopItem) {
        if (!(e.ctrlKey || e.metaKey || e.shiftKey)) {
            selected.clear();
            return;
        }
        if (selected.has(item.id)) selected.delete(item.id);
        else selected.add(item.id);
        e.preventDefault();
        e.stopPropagation();
    }

    $effect(() => {
        function onKey(e: KeyboardEvent) {
            if (e.key !== "Escape" || !selected.size) return;
            if (document.querySelector('[role="menu"], [role="dialog"]'))
                return;
            selected.clear();
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    });

    // The selection box, in the grid's own coordinates (they move with scrolling).
    let band = $state<{
        x0: number;
        y0: number;
        x1: number;
        y1: number;
    } | null>(null);
    let bandKeep: string[] = [];

    const bandBox = $derived(
        band && {
            left: Math.min(band.x0, band.x1),
            top: Math.min(band.y0, band.y1),
            width: Math.abs(band.x1 - band.x0),
            height: Math.abs(band.y1 - band.y0),
        },
    );

    function inGrid(e: PointerEvent) {
        const box = grid!.getBoundingClientRect();
        return { x: e.clientX - box.left, y: e.clientY - box.top };
    }

    function bandStart(e: PointerEvent) {
        if (
            !grid ||
            e.button !== 0 ||
            (e.target as Element).closest("[data-desk-item]")
        )
            return;
        e.preventDefault();
        grid.setPointerCapture(e.pointerId);
        bandKeep = e.ctrlKey || e.metaKey || e.shiftKey ? [...selected] : [];
        selected.clear();
        bandKeep.forEach((id) => selected.add(id));
        const p = inGrid(e);
        band = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
    }

    function bandMove(e: PointerEvent) {
        if (!band || !grid) return;
        // Scroll the desktop when the box reaches its top or bottom edge.
        const scroller = grid.closest(".overflow-y-auto");
        if (scroller) {
            const box = scroller.getBoundingClientRect();
            if (e.clientY > box.bottom - 24) scroller.scrollTop += 12;
            else if (e.clientY < box.top + 24) scroller.scrollTop -= 12;
        }
        const p = inGrid(e);
        band = { ...band, x1: p.x, y1: p.y };
        const r = bandBox!;
        selected.clear();
        bandKeep.forEach((id) => selected.add(id));
        for (const el of grid.querySelectorAll<HTMLElement>(
            "[data-desk-item]",
        )) {
            const {
                offsetLeft: x,
                offsetTop: y,
                offsetWidth: w,
                offsetHeight: h,
            } = el;
            if (
                x < r.left + r.width &&
                x + w > r.left &&
                y < r.top + r.height &&
                y + h > r.top
            ) {
                selected.add(el.dataset.deskItem!);
            }
        }
    }

    function bandEnd() {
        band = null;
    }

    // ---- Dragging ----

    // Set while desktop icons are being dragged: the one grabbed, and all moving.
    let dragFrom = $state.raw<{ anchor: DesktopItem; items: DesktopItem[] } | null>(null);
    let hoverCells = $state<{ cell: number; w: number; h: number }[]>([]);
    let hoverFolder = $state<string | null>(null);

    // Anything being dragged over the desktop (icons, widgets, or from elsewhere).
    const dragging = $derived(!!dragFrom || !!dragState.id);
    const movingIds = $derived(new Set(dragFrom?.items.map((i) => i.id) ?? []));

    // Preview while dragging: icons that would swap or step aside are shown
    // in their new place already. The dragged items stay put (faded); the
    // dashed boxes show where they land.
    const preview = $derived.by(() => {
        const cell = lastCell;
        if (!dragFrom || cell === null || hoverFolder) return new Map<string, number>();
        return landing(cell);
    });

    const shownCell = (item: DesktopItem) =>
        movingIds.has(item.id) ? item.cell : (preview.get(item.id) ?? item.cell);

    // The folder or collection a drop would go into, for the "Move into" label.
    const intoItem = $derived(hoverFolder ? items.find((i) => i.target === hoverFolder) : undefined);
    let lastCell = $state<number | null>(null);

    // The folder tile under the pointer, if any (DesktopIcon marks it with data-folder-tile).
    function folderUnder(e: DragEvent) {
        const el =
            e.target instanceof Element
                ? e.target.closest("[data-folder-tile]")
                : null;
        return el?.getAttribute("data-folder-tile") ?? null;
    }

    // Widgets, collections shown as widgets, and anything bigger than one
    // cell: these never get pushed aside, and never move like a single icon.
    const isBig = (i: DesktopItem) => !!i.widget || i.form === "widget" || (i.w ?? 1) * (i.h ?? 1) > 1;

    // Is this cell part of a widget (other than the one being moved)?
    function coveredByWidget(cell: number, exceptId: string) {
        return items.some((i) => isBig(i) && i.id !== exceptId && cellsOf(i, columns).includes(cell));
    }

    // The free cell closest to `from` (by rows and columns), for an icon
    // stepping aside. Falls back to the next free cell after the last row.
    function nearestFree(taken: Set<number>, from: number) {
        const r0 = rowOf(from);
        const c0 = colOf(from);
        for (let d = 1; d < rows + columns; d++) {
            let best: number | null = null;
            for (let r = Math.max(0, r0 - d); r <= r0 + d; r++) {
                for (let c = Math.max(0, c0 - d); c <= Math.min(columns - 1, c0 + d); c++) {
                    if (Math.max(Math.abs(r - r0), Math.abs(c - c0)) !== d) continue;
                    const x = r * columns + c;
                    if (!taken.has(x) && (best === null || x < best)) best = x;
                }
            }
            if (best !== null) return best;
        }
        return freeSpot(taken, from, 1, 1, columns);
    }

    // Where everything goes if the grabbed item is dropped on `cell`. The
    // result also holds icons that step aside, so it doubles as the preview.
    //  - One icon onto another icon: they swap.
    //  - Otherwise the dragged items keep their layout and land where pointed;
    //    single icons in the way step aside to the nearest free place.
    //  - If that would cover another widget, they move on to the next place
    //    where they fit instead (widgets are never pushed).
    function landing(cell: number) {
        const result = new Map<string, number>();
        if (!dragFrom) return result;
        const { anchor, items: moving } = dragFrom;
        if (moving.length === 1 && !isBig(anchor) && !coveredByWidget(cell, anchor.id)) {
            const other = items.find((i) => i.cell === cell && i.id !== anchor.id);
            if (other) result.set(other.id, anchor.cell);
            return result.set(anchor.id, cell);
        }
        const dr = rowOf(cell) - rowOf(anchor.cell);
        const dc = colOf(cell) - colOf(anchor.cell);
        const ids = new Set(moving.map((m) => m.id));

        // Where pointed, for each dragged item.
        const wanted = new Map<string, number>();
        for (const m of moving) {
            const w = m.w ?? 1;
            const r = Math.max(0, rowOf(m.cell) + dr);
            const c = Math.min(columns - w, Math.max(0, colOf(m.cell) + dc));
            wanted.set(m.id, r * columns + c);
        }
        const target = new Set<number>();
        let clash = false;
        for (const m of moving) {
            for (const x of cellsOf({ cell: wanted.get(m.id)!, w: m.w, h: m.h }, columns)) {
                if (target.has(x)) clash = true;
                target.add(x);
            }
        }
        const stayBig = items.filter((i) => !ids.has(i.id) && isBig(i));
        if (!clash && ![...takenBy(stayBig, columns)].some((x) => target.has(x))) {
            for (const [id, c] of wanted) result.set(id, c);
            // Single icons under the dropped items step aside, nearest first.
            const pushed = items.filter((i) => !ids.has(i.id) && !isBig(i) && target.has(i.cell));
            const taken = takenBy(items.filter((i) => !ids.has(i.id) && !pushed.includes(i)), columns);
            for (const x of target) taken.add(x);
            for (const p of pushed) {
                const spot = nearestFree(taken, p.cell);
                taken.add(spot);
                result.set(p.id, spot);
            }
            return result;
        }

        const taken = takenBy(items.filter((i) => !ids.has(i.id)), columns);
        for (const m of [anchor, ...moving.filter((m) => m.id !== anchor.id)]) {
            const w = m.w ?? 1;
            const h = m.h ?? 1;
            const r = Math.max(0, rowOf(m.cell) + dr);
            const c = Math.min(columns - w, Math.max(0, colOf(m.cell) + dc));
            const got = freeSpot(taken, r * columns + c, w, h, columns);
            for (const x of cellsOf({ cell: got, w, h }, columns)) taken.add(x);
            result.set(m.id, got);
        }
        return result;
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

    function startDrag(e: DragEvent, item: DesktopItem) {
        if (!selected.has(item.id)) selectOnly(item.id);
        const moving = items.filter((i) => selected.has(i.id));
        dragFrom = { anchor: item, items: moving };
        // Shared with the sidebar and folder windows, so they can take the drop
        // too. Widgets aren't bookmarks: they only move on the desktop.
        clearDrag();
        const targets = moving.map((i) => i.target).filter(Boolean);
        if (targets.length) {
            dragState.id = targets[0] ?? null;
            dragState.ids = targets;
            dragState.fromDesktop = true;
        }
        if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = "move";
            if (!e.dataTransfer.types.length)
                e.dataTransfer.setData("text/plain", titleOf(item));
            if (moving.length > 1) countImage(e, moving.length);
        }
    }

    function endDrag() {
        dragFrom = null;
        hoverCells = [];
        hoverFolder = null;
        lastCell = null;
        clearDrag();
    }

    function onDragOver(e: DragEvent) {
        if (!grid || (!dragState.id && !dragFrom)) return;
        e.preventDefault();
        edgeScroll(e); // a long desktop scrolls when you hold near its edge
        const folder = dragState.id ? folderUnder(e) : null;
        if (folder && !draggedIds().includes(folder)) {
            // Over a folder tile: the drop goes into the folder, not into a cell.
            hoverFolder = folder;
            hoverCells = [];
            lastCell = null;
            return;
        }
        hoverFolder = null;
        const cell = cellFromPoint(e, grid, columns, rowHeight);
        if (cell === lastCell) return;
        lastCell = cell;
        // Dashed boxes only for the dragged items, not for icons stepping aside.
        hoverCells = dragFrom
            ? [...landing(cell)].filter(([id]) => dragFrom!.items.some((m) => m.id === id)).map(([id, c]) => {
                  const it = items.find((i) => i.id === id);
                  return { cell: c, w: it?.w ?? 1, h: it?.h ?? 1 };
              })
            : [{ cell, w: 1, h: 1 }];
    }

    async function onDrop(e: DragEvent) {
        e.preventDefault();
        if (!grid) return;
        const own = dragFrom;
        // The bookmarks being dragged (widgets have none).
        const ids = own ? own.items.map((i) => i.target).filter(Boolean) : draggedIds();
        const folder = ids.length ? folderUnder(e) : null;
        const cell = cellFromPoint(e, grid, columns, rowHeight);
        const moves = own ? landing(cell) : null;
        const fromFolder = dragState.fromFolder;
        endDrag();
        if (!own && !ids.length) return;
        const label = nameFor(ids, (id) => index.get(id)?.title);

        try {
            if (folder && !ids.includes(folder)) {
                // Really move them into the folder in Firefox.
                await moveIntoFolder(ids, folder, `Moved ${label}`, !!own);
            } else if (own) {
                // Swaps and icons stepping aside are all in `moves`; one undo step.
                desktopChange(`Moved ${own.items.length === 1 ? titleOf(own.anchor) : `${own.items.length} items`}`, () =>
                    setCells(moves!),
                );
            } else if (fromFolder) {
                // Out of a folder window: they leave that folder.
                await moveOutToDesktop(
                    ids,
                    `Moved ${label} to the desktop`,
                    cell,
                );
            } else {
                // From the sidebar: a shortcut; the bookmark stays where it is.
                placeAll(ids, cell);
            }
        } catch (err) {
            console.warn("Firefox refused the move", err);
        }
    }

    // ---- Right-click menu ----

    let menuFor = $state<"items" | "empty">("empty");

    const sizes: { id: IconSize; label: string }[] = [
        { id: "small", label: "Small" },
        { id: "medium", label: "Medium" },
        { id: "large", label: "Large" },
    ];

    let nameOpen = $state(false);
    let folderItems = $state<DesktopItem[]>([]);

    function count(list: DesktopItem[]) {
        return list.length === 1
            ? `"${titleOf(list[0]!)}"`
            : `${list.length} items`;
    }

    function removeFromDesk(list: DesktopItem[]) {
        desktopChange(`Removed ${count(list)} from the desktop`, () =>
            list.forEach((i) => removeFromDesktop(i.id)),
        );
    }

    function removeFromSpace(list: DesktopItem[]) {
        desktopChange(
            `Removed ${count(list)} from ${currentSpace().name}`,
            () => list.forEach((i) => (i.widget ? removeFromDesktop(i.id) : takeOffDesktop(i.target))),
        );
    }

    // A new folder (in Other Bookmarks) holding these, placed where the first one was.
    async function makeFolder(title: string) {
        const list = folderItems.filter((i) => !i.widget);
        const name = title || "New folder";
        try {
            await recordAsOne(`Made folder "${name}"`, async () => {
                rememberSpace();
                const cell = Math.min(...list.map((i) => i.cell));
                const folder = await createFolder("unfiled_____", name);
                for (const i of list)
                    await moveNode(i.target, { parentId: folder.id });
                list.forEach((i) => takeOffDesktop(i.target));
                placeAll([folder.id], cell);
                selectOnly(
                    currentSpace().desktop.find((d) => d.target === folder.id)
                        ?.id ?? "",
                );
            });
        } catch (err) {
            console.warn("Firefox refused the change", err);
        }
    }

    // Places items one after another from the top left, each where it fits.
    function relayout(order: DesktopItem[]) {
        const taken = new Set<number>();
        const moves = new Map<string, number>();
        for (const it of order) {
            const w = it.w ?? 1;
            const h = it.h ?? 1;
            const cell = freeSpot(taken, 0, w, h, columns);
            for (const x of cellsOf({ cell, w, h }, columns)) taken.add(x);
            moves.set(it.id, cell);
        }
        return moves;
    }

    function arrangeByName() {
        const sorted = [...items].sort((a, b) =>
            titleOf(a).localeCompare(titleOf(b), undefined, { sensitivity: "base", numeric: true }),
        );
        desktopChange("Arranged icons by name", () => setCells(relayout(sorted)));
    }

    // Closes the gaps: items fill the grid from the top left, in their current order.
    function tidyUp() {
        const sorted = [...items].sort((a, b) => a.cell - b.cell);
        desktopChange("Tidied up the desktop", () => setCells(relayout(sorted)));
    }

    // Sizes a collection can take as a widget.
    const PEEK_SIZES = [
        { w: 2, h: 2, label: "Medium" },
        { w: 3, h: 2, label: "Wide" },
        { w: 2, h: 3, label: "Tall" },
        { w: 3, h: 3, label: "Large" },
    ];

    function addWidget(id: string) {
        const def = WIDGETS[id];
        if (def) addWidgetToDesktop(def.id, def.label, def.sizes[0]!.w, def.sizes[0]!.h);
    }
</script>

<ContextMenu.Root>
    <ContextMenu.Trigger class="block min-h-full">
        <div
            bind:this={grid}
            role="list"
            aria-label="Desktop"
            class="relative touch-none select-none"
            style:height="{rows * rowHeight}px"
            onpointerdown={bandStart}
            onpointermove={bandMove}
            onpointerup={bandEnd}
            onpointercancel={bandEnd}
            ondragover={onDragOver}
            ondragleave={(e) => {
                if (!grid?.contains(e.relatedTarget as Node)) {
                    hoverCells = [];
                    hoverFolder = null;
                    lastCell = null;
                }
            }}
            ondrop={onDrop}
            oncontextmenu={(e) => {
                if ((e.target as Element).closest("[data-desk-item]")) return;
                selected.clear();
                menuFor = "empty";
            }}
        >
            <!-- While dragging: a faint grid of the cells you can drop on -->
            {#if dragging && gridWidth}
                <div
                    transition:fade={{ duration: ms(150) }}
                    class="pointer-events-none absolute inset-0"
                    style:background-image="linear-gradient(to right, color-mix(in oklab, var(--foreground) 9%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklab, var(--foreground) 9%, transparent) 1px, transparent 1px)"
                    style:background-size="{gridWidth / columns}px {rowHeight}px"
                ></div>
            {/if}

            <!-- Dashed boxes showing where a drop will land (they glide with the pointer) -->
            {#each hoverCells as spot, i (i)}
                {@const b = box(spot.cell, spot.w, spot.h)}
                <div
                    class="pointer-events-none absolute p-1 transition-[left,top,width,height] duration-100 ease-out motion-reduce:transition-none"
                    style:left="{b.left}px"
                    style:top="{b.top}px"
                    style:width="{b.width}px"
                    style:height="{b.height}px"
                >
                    <div class="h-full w-full rounded-xl border-2 border-dashed border-primary/70 bg-primary/10"></div>
                </div>
            {/each}

            {#if bookmarks.roots.length}
                {#each items as item (item.id)}
                    {@const b = box(shownCell(item), item.w ?? 1, item.h ?? 1)}
                    {@const isSelected = selected.has(item.id)}
                    {@const into = hoverFolder !== null && hoverFolder === item.target}
                    <div
                        role="listitem"
                        data-desk-item={item.id}
                        in:scale={{ start: 0.6, duration: ms(180) }}
                        out:scale={{ start: 0.6, duration: ms(140) }}
                        class="absolute min-w-0 rounded-xl p-1 transition-[left,top,width,height,opacity,transform,background-color] duration-200 ease-out motion-reduce:transition-none"
                        class:opacity-40={movingIds.has(item.id)}
                        class:scale-105={into && item.form === "widget"}
                        style:left="{b.left}px"
                        style:top="{b.top}px"
                        style:width="{b.width}px"
                        style:height="{b.height}px"
                        style:box-shadow={into && item.form === "widget" ? "0 0 0 2px var(--primary)" : undefined}
                        style:background-color={isSelected
                            ? "color-mix(in oklab, var(--primary) 18%, transparent)"
                            : undefined}
                        style:outline={isSelected
                            ? "1px solid color-mix(in oklab, var(--primary) 45%, transparent)"
                            : undefined}
                        draggable={item.widget || item.form === "widget" ? "false" : "true"}
                        onclickcapture={(e) => itemClick(e, item)}
                        ondragstart={(e) => startDrag(e, item)}
                        ondragend={endDrag}
                        oncontextmenu={() => {
                            if (!selected.has(item.id)) selectOnly(item.id);
                            menuFor = "items";
                        }}
                    >
                        {#if item.widget}
                            <!-- its grip starts the drag; the event reaches ondragstart above -->
                            <WidgetItem {item} />
                        {:else if item.form === "widget" && index.get(item.target)}
                            <!-- a collection shown as a widget -->
                            <WidgetItem {item} node={index.get(item.target)} />
                        {:else}
                            <DesktopIcon
                                node={index.get(item.target)}
                                dropTarget={hoverFolder === item.target}
                            />
                        {/if}
                    </div>
                {/each}
            {/if}

            <!-- Dropping onto a folder or collection puts it inside: say so -->
            {#if intoItem && gridWidth}
                {@const b = box(intoItem.cell, intoItem.w ?? 1, intoItem.h ?? 1)}
                <div
                    transition:fade={{ duration: ms(100) }}
                    class="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-primary-foreground shadow"
                    style:left="{b.left + b.width / 2}px"
                    style:top="{b.top + 2}px"
                >
                    Move into “{titleOf(intoItem)}”
                </div>
            {/if}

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

    <ContextMenu.Content class="w-56">
        {#if menuFor === "items" && picked.length === 1 && picked[0]!.widget}
            {@const item = picked[0]!}
            {@const def = WIDGETS[item.widget ?? ""]}
            <ContextMenu.Label class="text-muted-foreground">{def?.label ?? "Widget"}</ContextMenu.Label>
            {#if def && def.sizes.length > 1}
                <ContextMenu.Sub>
                    <ContextMenu.SubTrigger>Size</ContextMenu.SubTrigger>
                    <ContextMenu.SubContent class="w-40">
                        <ContextMenu.RadioGroup
                            value="{item.w ?? 1}x{item.h ?? 1}"
                            onValueChange={(v) => {
                                const [w = 1, h = 1] = v.split("x").map(Number);
                                resizeWidgetOnDesktop(item, w, h, def.label);
                            }}
                        >
                            {#each def.sizes as size (size.label)}
                                <ContextMenu.RadioItem value="{size.w}x{size.h}">
                                    {size.label} <span class="ml-auto text-xs text-muted-foreground">{size.w}×{size.h}</span>
                                </ContextMenu.RadioItem>
                            {/each}
                        </ContextMenu.RadioGroup>
                    </ContextMenu.SubContent>
                </ContextMenu.Sub>
            {/if}
            {#each def?.menu?.(item) ?? [] as entry (entry.label)}
                <ContextMenu.Item onSelect={entry.run}>{entry.label}</ContextMenu.Item>
            {/each}
            <ContextMenu.Separator />
            <ContextMenu.Item class="text-destructive" onSelect={() => removeFromDesk([item])}>
                Remove widget
            </ContextMenu.Item>
        {:else if menuFor === "items" && picked.length > 1}
            {@const list = picked}
            <ContextMenu.Label class="text-muted-foreground">
                {list.length} items
            </ContextMenu.Label>
            {#if list.some((i) => !i.widget)}
                <ContextMenu.Item
                    onSelect={() => {
                        folderItems = list;
                        nameOpen = true;
                    }}
                >
                    New folder with these…
                </ContextMenu.Item>
            {/if}
            <ContextMenu.Separator />
            <ContextMenu.Item onSelect={() => removeFromDesk(list)}>
                Remove from desktop
            </ContextMenu.Item>
            <ContextMenu.Item
                class="text-destructive"
                onSelect={() => removeFromSpace(list)}
            >
                Remove from {currentSpace().name}
            </ContextMenu.Item>
        {:else if menuFor === "items" && picked.length === 1}
            {@const item = picked[0]!}
            {@const node = index.get(item.target)}
            {#if node?.url}
                <ContextMenu.Item
                    onSelect={() => browser.tabs.create({ url: node.url })}
                >
                    Open in new tab
                </ContextMenu.Item>
            {:else if node?.children}
                {@const kind = kindOf(node)}
                <ContextMenu.Item onSelect={() => launch(node.id)}>
                    Open {kind.label.toLowerCase()}
                </ContextMenu.Item>
                {#each kind.actions ?? [] as action (action.label)}
                    <ContextMenu.Item onSelect={() => action.run(node)}>{action.label}</ContextMenu.Item>
                {/each}
                <ContextMenu.Separator />
                <ContextMenu.Sub>
                    <ContextMenu.SubTrigger>Show as</ContextMenu.SubTrigger>
                    <ContextMenu.SubContent class="w-44">
                        <ContextMenu.RadioGroup
                            value={item.form === "widget" ? `${item.w ?? 1}x${item.h ?? 1}` : "icon"}
                            onValueChange={(v) => {
                                if (v === "icon") resizeWidgetOnDesktop(item, 1, 1, node.title, "icon");
                                else {
                                    const [w = 1, h = 1] = v.split("x").map(Number);
                                    resizeWidgetOnDesktop(item, w, h, node.title, "widget");
                                }
                            }}
                        >
                            <ContextMenu.RadioItem value="icon">Icon</ContextMenu.RadioItem>
                            {#each PEEK_SIZES as size (size.label)}
                                <ContextMenu.RadioItem value="{size.w}x{size.h}">
                                    Widget, {size.label.toLowerCase()}
                                    <span class="ml-auto text-xs text-muted-foreground">{size.w}×{size.h}</span>
                                </ContextMenu.RadioItem>
                            {/each}
                        </ContextMenu.RadioGroup>
                    </ContextMenu.SubContent>
                </ContextMenu.Sub>
                <FolderLookMenu id={node.id} />
                <TurnIntoMenu id={node.id} />
            {/if}
            {#if node}<ContextMenu.Separator />{/if}
            <ContextMenu.Item onSelect={() => removeFromDesk([item])}>
                Remove from desktop
            </ContextMenu.Item>
            {#if node}
                <ContextMenu.Item
                    class="text-destructive"
                    onSelect={() => removeFromSpace([item])}
                >
                    Remove from {currentSpace().name}
                </ContextMenu.Item>
            {/if}
        {:else}
            <ContextMenu.Item onSelect={() => openAdd()}>New…</ContextMenu.Item>
            <ContextMenu.Sub>
                <ContextMenu.SubTrigger>Add widget</ContextMenu.SubTrigger>
                <ContextMenu.SubContent class="w-44">
                    {#each WIDGET_LIST as w (w.id)}
                        <ContextMenu.Item onSelect={() => addWidget(w.id)}>{w.label}</ContextMenu.Item>
                    {/each}
                </ContextMenu.SubContent>
            </ContextMenu.Sub>
            <ContextMenu.Separator />
            <ContextMenu.Sub>
                <ContextMenu.SubTrigger>Icon size</ContextMenu.SubTrigger>
                <ContextMenu.SubContent class="w-36">
                    <ContextMenu.RadioGroup
                        value={settings.iconSize}
                        onValueChange={(v) => {
                            settings.iconSize = v as IconSize;
                            saveSettings();
                        }}
                    >
                        {#each sizes as s (s.id)}
                            <ContextMenu.RadioItem value={s.id}>
                                {s.label}
                            </ContextMenu.RadioItem>
                        {/each}
                    </ContextMenu.RadioGroup>
                </ContextMenu.SubContent>
            </ContextMenu.Sub>
            <ContextMenu.Separator />
            <ContextMenu.Item disabled={!items.length} onSelect={arrangeByName}>
                Arrange by name
            </ContextMenu.Item>
            <ContextMenu.Item disabled={!items.length} onSelect={tidyUp}>
                Tidy up
            </ContextMenu.Item>
            <ContextMenu.Separator />
            <ContextMenu.Item
                disabled={!items.length}
                onSelect={() => items.forEach((i) => selected.add(i.id))}
            >
                Select all
            </ContextMenu.Item>
        {/if}
    </ContextMenu.Content>
</ContextMenu.Root>

<!-- Open windows of this space, each drawn by its kind's window form -->
{#each windows() as w (w.id)}
    {@const node = index.get(w.target)}
    {@const kind = node ? kindOf(node) : null}
    {#if kind?.Window && w.mode !== "minimised"}
        <kind.Window winId={w.id} />
    {/if}
{/each}

<EditBookmarkDialog
    bind:open={nameOpen}
    heading="New folder with {count(folderItems.filter((i) => !i.widget))}"
    title="New folder"
    url={null}
    onsave={(title) => makeFolder(title)}
/>
