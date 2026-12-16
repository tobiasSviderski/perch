<script lang="ts">
    // The tray button in the Library header. Drop bookmarks or folders on it
    // to park them; browse the tree freely; then drag the tray onto the place
    // they should go. Click it to see what's in it, take single items out by
    // dragging, or empty it.
    import PackageIcon from "@lucide/svelte/icons/package";
    import PackageOpenIcon from "@lucide/svelte/icons/package-open";
    import XIcon from "@lucide/svelte/icons/x";
    import FolderIcon from "@lucide/svelte/icons/folder";
    import { bookmarks, dragState, draggedIds, clearDrag } from "$lib/bookmarks/store.svelte";
    import { indexTree } from "$lib/bookmarks/view";
    import { tray, loadTray, addToTray, removeFromTray, emptyTray } from "$lib/bookmarks/tray.svelte";
    import BookmarkIcon from "./BookmarkIcon.svelte";

    loadTray();

    const index = $derived(indexTree(bookmarks.roots));
    // Things deleted meanwhile drop out of the tray by themselves.
    const held = $derived(tray.ids.map((id) => index.get(id)).filter((n) => !!n));

    let open = $state(false);
    // The list is placed on screen by the button, kept inside the window
    // (the sidebar can be narrow, and the button sits near its middle).
    let place = $state({ top: 0, left: 0 });
    function toggleList() {
        open = !open;
        if (!open || !root) return;
        const r = root.getBoundingClientRect();
        const width = 256;
        place = { top: r.bottom + 4, left: Math.max(8, Math.min(r.right - width, innerWidth - width - 8)) };
    }
    let over = $state(false);
    let root = $state<HTMLElement | null>(null);
    // A drag that started from the tray (all of it, or one item).
    let leaving: string[] = [];

    // Something dragged from elsewhere can be dropped in.
    const canTake = () => !!dragState.id && !leaving.length;

    function countImage(e: DragEvent, text: string) {
        const ghost = document.createElement("div");
        ghost.textContent = text;
        ghost.style.cssText =
            "position:fixed;top:-100px;left:0;padding:6px 12px;border-radius:9999px;" +
            "background:#222;color:#fff;font:600 13px system-ui";
        document.body.appendChild(ghost);
        e.dataTransfer?.setDragImage(ghost, 12, 12);
        setTimeout(() => ghost.remove());
    }

    function startDrag(e: DragEvent, ids: string[]) {
        e.stopPropagation();
        clearDrag();
        dragState.id = ids[0] ?? null;
        dragState.ids = ids;
        leaving = ids;
        if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
        if (ids.length > 1) countImage(e, `${ids.length} items`);
    }

    function endDrag(e: DragEvent) {
        // Dropped somewhere that took them: they leave the tray.
        if (e.dataTransfer?.dropEffect && e.dataTransfer.dropEffect !== "none") removeFromTray(leaving);
        leaving = [];
        clearDrag();
    }

    // Close the list when clicking elsewhere.
    $effect(() => {
        if (!open) return;
        const away = (e: PointerEvent) => {
            if (root && !root.contains(e.target as Node)) open = false;
        };
        window.addEventListener("pointerdown", away);
        return () => window.removeEventListener("pointerdown", away);
    });
</script>

<div class="relative" bind:this={root}>
    <button
        draggable={held.length ? "true" : "false"}
        ondragstart={(e) => startDrag(e, held.map((n) => n.id))}
        ondragend={endDrag}
        ondragover={(e) => {
            if (!canTake()) return;
            e.preventDefault();
            over = true;
        }}
        ondragleave={(e) => {
            const to = e.relatedTarget as Node | null;
            if (!(to && e.currentTarget.contains(to))) over = false;
        }}
        ondrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            over = false;
            if (canTake()) addToTray(draggedIds());
        }}
        onclick={toggleList}
        class="relative flex items-center gap-1 rounded px-1 py-1 transition-colors hover:bg-accent motion-reduce:transition-none"
        class:bg-accent={open}
        style:box-shadow={over ? "inset 0 0 0 1px var(--primary)" : undefined}
        style:background-color={over ? "color-mix(in oklab, var(--primary) 18%, transparent)" : undefined}
        aria-label="Tray"
        title={held.length
            ? `Tray: ${held.length} waiting. Drag the tray onto a folder to move them all there.`
            : "Tray: drop bookmarks here while dragging, then drag the tray to where they belong"}
    >
        {#if held.length || over}
            <PackageOpenIcon class="size-4" />
        {:else}
            <PackageIcon class="size-4" />
        {/if}
        {#if held.length}
            <span class="min-w-4 rounded-full bg-primary px-1 text-center text-[10px] leading-4 font-semibold text-primary-foreground">
                {held.length}
            </span>
        {/if}
    </button>

    {#if open}
        <div
            class="fixed z-50 w-64 rounded-lg border bg-popover p-1.5 text-popover-foreground shadow-lg"
            style:top="{place.top}px"
            style:left="{place.left}px"
        >
            {#if held.length}
                <p class="px-1.5 pb-1.5 text-xs text-muted-foreground">
                    Drag the tray, or one item, onto a folder in the tree.
                </p>
                <ul class="max-h-64 space-y-0.5 overflow-y-auto">
                    {#each held as n (n.id)}
                        <li
                            draggable="true"
                            ondragstart={(e) => startDrag(e, [n.id])}
                            ondragend={endDrag}
                            class="group flex cursor-grab items-center gap-1.5 rounded px-1.5 py-1 text-sm hover:bg-accent"
                        >
                            {#if n.url}
                                <BookmarkIcon url={n.url} title={n.title} />
                            {:else}
                                <FolderIcon class="size-3.5 shrink-0 text-muted-foreground" />
                            {/if}
                            <span class="min-w-0 flex-1 truncate">{n.title || n.url}</span>
                            <button
                                onclick={() => removeFromTray([n.id])}
                                class="rounded p-0.5 opacity-0 group-hover:opacity-100 hover:bg-background"
                                aria-label="Take out of the tray"
                                title="Take out of the tray (it stays where it is)"
                            >
                                <XIcon class="size-3" />
                            </button>
                        </li>
                    {/each}
                </ul>
                <button
                    onclick={() => {
                        emptyTray();
                        open = false;
                    }}
                    class="mt-1 w-full rounded px-1.5 py-1 text-left text-xs text-muted-foreground hover:bg-accent"
                >
                    Empty the tray (nothing is moved or deleted)
                </button>
            {:else}
                <p class="p-1.5 text-xs text-muted-foreground">
                    The tray is empty. While dragging a bookmark or folder, drop it here. Nothing moves until
                    you drag the tray onto a folder.
                </p>
            {/if}
        </div>
    {/if}
</div>
