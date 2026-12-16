<script lang="ts">
    // The Nest: what is saved in the current space, like a workspace.
    // Saved: Collections (Sessions, Queues…) on top, then everything else saved
    // here as one list. Open: open tabs. History: recent pages.
    import * as ContextMenu from "$lib/components/ui/context-menu/index.js";
    import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
    import PlusIcon from "@lucide/svelte/icons/plus";
    import FolderPlusIcon from "@lucide/svelte/icons/folder-plus";
    import LinkIcon from "@lucide/svelte/icons/link";
    import EditBookmarkDialog from "./EditBookmarkDialog.svelte";
    import { createFolder } from "$lib/bookmarks/api";
    import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
    import PinIcon from "@lucide/svelte/icons/pin";
    import BookmarkTree from "./BookmarkTree.svelte";
    import CollectionsList from "./CollectionsList.svelte";
    import OpenTabs from "./OpenTabs.svelte";
    import TrayButton from "./TrayButton.svelte";
    import HistoryList from "./HistoryList.svelte";
    import { bookmarks, dragState, draggedIds, clearDrag } from "$lib/bookmarks/store.svelte";
    import { moveBookmark, type Where } from "$lib/bookmarks/dnd";
    import { indexTree } from "$lib/bookmarks/view";
    import { kindOf } from "$lib/kinds/registry";
    import { currentSpace, saveItem, removeItem, removeFromDesktop } from "$lib/spaces.svelte";
    import { placeAll } from "$lib/desktop/actions";

    type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;
    type Tab = "saved" | "open" | "history";

    const tabs: { id: Tab; label: string }[] = [
        { id: "saved", label: "Saved" },
        { id: "open", label: "Open" },
        { id: "history", label: "History" },
    ];
    let tab = $state<Tab>("saved");

    const index = $derived(indexTree(bookmarks.roots));
    const space = $derived(currentSpace());
    const savedIds = $derived(space.ungrouped);

    // Sessions, Inboxes… go in Collections; folders and links in the list below.
    function isCollection(n: BookmarkNode) {
        const id = kindOf(n).id;
        return id !== "folder" && id !== "link";
    }

    const savedNodes = $derived(
        savedIds.map((id) => index.get(id)).filter((n): n is BookmarkNode => !!n),
    );
    const collections = $derived(savedNodes.filter(isCollection));
    const others = $derived(savedNodes.filter((n) => !isCollection(n)));

    let othersCollapsed = $state(false);

    // ---- "+": a new folder or link, made in Other Bookmarks and saved here ----

    let newOpen = $state(false);
    let newDialog = $state({ heading: "", title: "", url: null as string | null });

    function askNew(link: boolean) {
        newDialog = link
            ? { heading: "New link", title: "", url: "https://" }
            : { heading: "New folder", title: "New folder", url: null };
        newOpen = true;
    }

    async function createNew(title: string, url?: string) {
        try {
            if (newDialog.url === null) {
                const folder = await createFolder("unfiled_____", title || "New folder");
                saveItem(folder.id);
                return;
            }
            let address = (url ?? "").trim();
            if (!address || address === "https://") return;
            if (!/^[a-z]+:/i.test(address)) address = `https://${address}`;
            const name = title || new URL(address).hostname.replace(/^www\./, "");
            const made = await browser.bookmarks.create({ parentId: "unfiled_____", title: name, url: address });
            saveItem(made.id);
        } catch (err) {
            console.warn("Could not create it", err);
        }
    }

    // A bookmark shown here only because a saved folder holds it.
    function insideSavedFolder(id: string) {
        let parent = index.get(id)?.parentId;
        while (parent) {
            const p = parent;
            if (savedIds.includes(p)) return true;
            parent = index.get(p)?.parentId;
        }
        return false;
    }

    // ---- Dropping ----

    let over = $state(false);

    // Dropped on the list: save it in this space (from the Library, the desktop…).
    function dropOnList(e: DragEvent) {
        e.preventDefault();
        over = false;
        const ids = draggedIds();
        clearDrag();
        ids.forEach((id) => saveItem(id));
    }

    // Dropped on a row in the list. Into a folder: really move it there (and
    // stop saving it on its own). Next to a row: just save it in the space.
    async function dropOnItem(id: string, target: BookmarkNode, where: Where) {
        over = false;
        if (where === "inside") {
            await moveBookmark(id, target, where);
            if (savedIds.includes(id)) removeItem(id);
        } else {
            saveItem(id);
        }
        return true;
    }
</script>

{#snippet nestMenu(node: BookmarkNode)}
    {@const desk = space.desktop.find((d) => d.target === node.id)}
    {#if desk}
        <ContextMenu.Item onSelect={() => removeFromDesktop(desk.id)}>Remove from desktop</ContextMenu.Item>
    {:else}
        <ContextMenu.Item onSelect={() => placeAll([node.id], 0)}>Put on desktop</ContextMenu.Item>
    {/if}
    {#if savedIds.includes(node.id)}
        <ContextMenu.Item onSelect={() => removeItem(node.id)}>
            Remove from {space.name}
        </ContextMenu.Item>
    {:else if insideSavedFolder(node.id)}
        <ContextMenu.Item onSelect={() => saveItem(node.id)}>
            Also save on its own in {space.name}
        </ContextMenu.Item>
    {/if}
    <ContextMenu.Separator />
{/snippet}

<div class="flex h-full min-h-0 flex-col">
    <div class="m-2 flex items-center gap-1">
    <div role="tablist" aria-label="Nest" class="grid flex-1 grid-cols-3 gap-0.5 rounded-md bg-muted p-0.5">
        {#each tabs as t (t.id)}
            <button
                role="tab"
                aria-selected={tab === t.id}
                onclick={() => (tab = t.id)}
                class={tab === t.id
                    ? "rounded bg-background px-2 py-1 text-xs font-medium shadow-sm"
                    : "rounded px-2 py-1 text-xs text-muted-foreground hover:text-foreground"}
            >
                {t.label}
            </button>
        {/each}
    </div>
    <!-- the tray: park things here, drag it where they belong -->
    <TrayButton />
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {#if tab === "saved"}
            {#if !savedNodes.length}
                <div class="mb-3 flex gap-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
                    <PinIcon class="mt-0.5 size-4 shrink-0" />
                    <span>
                        Nothing saved in {space.name} yet. Drag bookmarks or folders here from the
                        Library, or right-click one › Save to {space.name}.
                    </span>
                </div>
            {/if}

            <CollectionsList nodes={collections} />

            <section
                aria-label="Folders and links"
                class="min-h-16 rounded-md pb-2 transition-colors"
                class:bg-accent={over}
                ondragover={(e) => {
                    if (!dragState.id) return;
                    e.preventDefault();
                    over = true;
                }}
                ondragleave={(e) => {
                    if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) over = false;
                }}
                ondrop={dropOnList}
            >
                <div class="flex items-center justify-between px-1">
                    <button
                        onclick={() => (othersCollapsed = !othersCollapsed)}
                        aria-expanded={!othersCollapsed}
                        class="flex flex-1 items-center gap-1 py-1 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                    >
                        <ChevronRightIcon class="size-3.5 transition-transform {othersCollapsed ? '' : 'rotate-90'}" />
                        Folders & links
                        <span class="ml-1 font-normal">{others.length}</span>
                    </button>
                    <DropdownMenu.Root>
                        <DropdownMenu.Trigger
                            class="flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
                        >
                            <PlusIcon class="size-3.5" /> New
                        </DropdownMenu.Trigger>
                        <DropdownMenu.Content align="end" class="w-44">
                            <DropdownMenu.Item onSelect={() => askNew(false)}>
                                <FolderPlusIcon class="size-4" /> New folder…
                            </DropdownMenu.Item>
                            <DropdownMenu.Item onSelect={() => askNew(true)}>
                                <LinkIcon class="size-4" /> New link…
                            </DropdownMenu.Item>
                        </DropdownMenu.Content>
                    </DropdownMenu.Root>
                </div>
                {#if !othersCollapsed}
                    {#if others.length}
                        <BookmarkTree nodes={others} reorder={false} menu={nestMenu} ondropitem={dropOnItem} desktopMarks />
                    {:else}
                        <p class="px-2 py-1 text-xs text-muted-foreground">Drop bookmarks or folders here to save them in {space.name}.</p>
                    {/if}
                {/if}
            </section>
        {:else if tab === "open"}
            <OpenTabs />
        {:else}
            <HistoryList />
        {/if}
    </div>
</div>

<EditBookmarkDialog
    bind:open={newOpen}
    heading={newDialog.heading}
    title={newDialog.title}
    url={newDialog.url}
    onsave={createNew}
/>
