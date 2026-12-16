<script lang="ts">
    import { bump } from "$lib/motion";
    // The Nest's Collections: every Session, Inbox… saved in this space, as a
    // tinted row with its kind's symbol and live status. Click opens its window,
    // drag it to the desktop, drop bookmarks onto it. Archives fold away below.
    import * as ContextMenu from "$lib/components/ui/context-menu/index.js";
    import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
    import PlusIcon from "@lucide/svelte/icons/plus";
    import PlayIcon from "@lucide/svelte/icons/play";
    import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
    import TurnIntoMenu from "$lib/components/kinds/TurnIntoMenu.svelte";
    import { kindOf } from "$lib/kinds/registry";
    import { KIND_LOOKS } from "$lib/kinds/badges";
    import type { CollectionKind } from "$lib/kinds/collections.svelte";
    import { openAdd } from "$lib/addDialog.svelte";
    import { lookOf } from "$lib/folderLooks.svelte";
    import { FOLDER_ICONS, type FolderIconName } from "$lib/kinds/folderIcons";
    import { launch } from "$lib/windows.svelte";
    import { dragState, draggedIds, clearDrag } from "$lib/bookmarks/store.svelte";
    import { moveIntoFolder, nameFor } from "$lib/desktop/actions";
    import { currentSpace, removeItem, removeFromDesktop } from "$lib/spaces.svelte";
    import { placeAll } from "$lib/desktop/actions";
    import MonitorIcon from "@lucide/svelte/icons/monitor";

    type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;

    let { nodes }: { nodes: BookmarkNode[] } = $props();

    const live = $derived(nodes.filter((n) => kindOf(n).id !== "archive"));
    const archived = $derived(nodes.filter((n) => kindOf(n).id === "archive"));
    let showArchived = $state(false);
    let collapsed = $state(false);

    // "New ›" opens the New dialog with that kind already picked.
    const NEW_KINDS: CollectionKind[] = ["database", "queue", "revisit", "smart", "session", "inbox"];

    // ---- Dragging: rows go to the desktop; bookmarks dropped on a row move into it ----

    let over = $state<string | null>(null);

    function dragStart(e: DragEvent, node: BookmarkNode) {
        clearDrag();
        dragState.id = node.id;
        if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
    }

    function dragOver(e: DragEvent, node: BookmarkNode) {
        if (!dragState.id || draggedIds().includes(node.id) || !kindOf(node).accepts) return;
        e.preventDefault();
        e.stopPropagation();
        over = node.id;
    }

    async function drop(e: DragEvent, node: BookmarkNode) {
        e.preventDefault();
        e.stopPropagation();
        const ids = draggedIds();
        const fromDesktop = dragState.fromDesktop;
        clearDrag();
        over = null;
        if (!ids.length) return;
        try {
            await moveIntoFolder(ids, node.id, `Moved ${nameFor(ids, () => undefined)} to "${node.title}"`, fromDesktop);
        } catch (err) {
            console.warn("Firefox refused the move", err);
        }
    }

    let menuNode = $state<BookmarkNode | null>(null);
</script>

{#snippet row(node: BookmarkNode)}
    {@const kind = kindOf(node)}
    {@const look = KIND_LOOKS[kind.id as CollectionKind]}
    {@const status = kind.status?.(node) ?? null}
    {@const folderLook = lookOf(node.id)}
    {@const FolderGlyph = FOLDER_ICONS[folderLook.icon as FolderIconName]}
    <div
        role="listitem"
        draggable="true"
        ondragstart={(e) => dragStart(e, node)}
        ondragend={clearDrag}
        ondragover={(e) => dragOver(e, node)}
        ondragleave={() => over === node.id && (over = null)}
        ondrop={(e) => drop(e, node)}
        oncontextmenu={() => (menuNode = node)}
        class="flex items-center gap-2 rounded-lg py-1.5 pr-1.5 pl-2.5 text-sm transition-shadow"
        class:ring-2={over === node.id}
        class:ring-primary={over === node.id}
        style:background="color-mix(in oklab, {look.color} 12%, transparent)"
    >
        <button
            onclick={() => launch(node.id)}
            title="Open “{node.title}” ({look.label.toLowerCase()})"
            class="flex min-w-0 flex-1 items-center gap-2 py-0.5 text-left"
        >
            <!-- the kind, with a hint saying what it is -->
            <span class="grid shrink-0 place-items-center" title="{look.label}: {look.about}">
                <look.Glyph size={16} color={look.color} />
            </span>
            {#if folderLook.style === "plain" && FolderGlyph}
                <!-- the folder's own icon, kept apart from the kind by a line -->
                <span class="h-4 w-px shrink-0 bg-border" aria-hidden="true"></span>
                <FolderGlyph size={16} color={folderLook.color ?? "currentColor"} class="shrink-0" />
            {/if}
            <span class="truncate font-medium">{node.title}</span>
        </button>
        {#if currentSpace().desktop.some((d) => d.target === node.id)}
            <span class="shrink-0 text-muted-foreground" title="On the desktop">
                <MonitorIcon class="size-3.5" />
            </span>
        {/if}
        {#if kind.id === "inbox" && status}
            <span
                class="rounded-full px-2 text-xs font-bold"
                style:background={look.color}
                style:color={look.ink}
            >
                {#key status}<span class="inline-block" in:bump>{status}</span>{/key}
            </span>
        {:else if status}
            <span class="shrink-0 text-xs" style:color={look.color}>
                {#key status}<span class="inline-block" in:bump>{status}</span>{/key}
            </span>
        {/if}
        {#if kind.actions?.length}
            {@const main = kind.actions[0]!}
            <button
                onclick={() => main.run(node)}
                aria-label={main.label}
                title={main.label}
                class="grid size-6 shrink-0 place-items-center rounded-md"
                style:background={look.color}
                style:color={look.ink}
            >
                <PlayIcon class="size-3" />
            </button>
        {/if}
    </div>
{/snippet}

<section aria-label="Collections" class="mb-3">
    <div class="flex items-center justify-between px-1 py-1">
        <button
            onclick={() => (collapsed = !collapsed)}
            aria-expanded={!collapsed}
            class="flex flex-1 items-center gap-1 py-1 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase"
        >
            <ChevronRightIcon class="size-3.5 transition-transform {collapsed ? '' : 'rotate-90'}" />
            Collections
            <span class="ml-1 font-normal">{nodes.length}</span>
        </button>
        <DropdownMenu.Root>
            <DropdownMenu.Trigger
                class="flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
            >
                <PlusIcon class="size-3.5" /> New
            </DropdownMenu.Trigger>
            <DropdownMenu.Content align="end" class="w-56">
                {#each NEW_KINDS as k (k)}
                    {@const look = KIND_LOOKS[k]}
                    <DropdownMenu.Item onSelect={() => openAdd(k)}>
                        <look.Glyph size={16} color={look.color} />
                        <span class="flex flex-col">
                            New {look.label.toLowerCase()}…
                            <span class="text-xs text-muted-foreground">{look.about}</span>
                        </span>
                    </DropdownMenu.Item>
                {/each}
                <DropdownMenu.Separator />
                <p class="px-2 py-1.5 text-xs text-muted-foreground">
                    Or right-click any folder › Turn into.
                </p>
            </DropdownMenu.Content>
        </DropdownMenu.Root>
    </div>

    {#if !collapsed}
    <ContextMenu.Root>
        <ContextMenu.Trigger>
            <div role="list" class="flex flex-col gap-1">
                {#each live as node (node.id)}
                    {@render row(node)}
                {:else}
                    <p class="px-2 py-1 text-xs text-muted-foreground">
                        Turn a saved folder into a Session or an Inbox, or make a new one.
                    </p>
                {/each}

                {#if archived.length}
                    <button
                        onclick={() => (showArchived = !showArchived)}
                        class="mt-1 flex items-center gap-1 px-1 text-xs text-muted-foreground hover:text-foreground"
                    >
                        <ChevronRightIcon class="size-3.5 transition-transform {showArchived ? 'rotate-90' : ''}" />
                        Archived ({archived.length})
                    </button>
                    {#if showArchived}
                        <div class="flex flex-col gap-1 opacity-70">
                            {#each archived as node (node.id)}
                                {@render row(node)}
                            {/each}
                        </div>
                    {/if}
                {/if}
            </div>
        </ContextMenu.Trigger>

        <ContextMenu.Content class="w-52">
            {#if menuNode}
                {@const node = menuNode}
                {@const kind = kindOf(node)}
                {@const desk = currentSpace().desktop.find((d) => d.target === node.id)}
                <ContextMenu.Item onSelect={() => launch(node.id)}>Open {kind.label.toLowerCase()}</ContextMenu.Item>
                {#each kind.actions ?? [] as action (action.label)}
                    <ContextMenu.Item onSelect={() => action.run(node)}>{action.label}</ContextMenu.Item>
                {/each}
                <ContextMenu.Separator />
                {#if desk}
                    <ContextMenu.Item onSelect={() => removeFromDesktop(desk.id)}>Remove from desktop</ContextMenu.Item>
                {:else}
                    <ContextMenu.Item onSelect={() => placeAll([node.id], 0)}>Put on desktop</ContextMenu.Item>
                {/if}
                <TurnIntoMenu id={node.id} />
                <ContextMenu.Separator />
                <ContextMenu.Item class="text-destructive" onSelect={() => removeItem(node.id)}>
                    Remove from {currentSpace().name}
                </ContextMenu.Item>
            {/if}
        </ContextMenu.Content>
    </ContextMenu.Root>
    {/if}
</section>
