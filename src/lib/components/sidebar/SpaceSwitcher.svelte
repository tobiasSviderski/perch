<script lang="ts">
    // Spaces as tabs while they fit (up to 3), the space menu when there are more.
    // Click a tab to switch, right-click it to rename, recolour or delete.
    // `compact` (the corner indicator) shows only the current space's name.
    import type { Snippet } from "svelte";
    import PlusIcon from "@lucide/svelte/icons/plus";
    import * as ContextMenu from "$lib/components/ui/context-menu/index.js";
    import EditBookmarkDialog from "./EditBookmarkDialog.svelte";
    import SpaceMenu from "./SpaceMenu.svelte";
    import {
        spaces,
        switchSpace,
        addSpace,
        renameSpace,
        recolorSpace,
        deleteSpace,
        SPACE_COLORS,
        type Space,
    } from "$lib/spaces.svelte";

    let {
        compact = false,
        menuClass,
        extra,
    }: { compact?: boolean; menuClass?: string; extra?: Snippet } = $props();

    const MAX_TABS = 3;
    const asTabs = $derived(spaces.list.length <= MAX_TABS);

    let menuSpace = $state<Space | null>(null);

    let nameOpen = $state(false);
    let nameDialog = $state({ heading: "", title: "", save: (_title: string) => {} });

    function askName(heading: string, title: string, save: (title: string) => void) {
        nameDialog = { heading, title, save };
        nameOpen = true;
    }

    function newSpace() {
        askName("New space", "New space", (name) => addSpace(name || "New space"));
    }

    function remove(space: Space) {
        if (spaces.list.length <= 1) return;
        if (confirm(`Delete the space "${space.name}"? Your bookmarks are not affected.`)) {
            deleteSpace(space.id);
        }
    }

    // The highlight behind the current space is one shape that slides to
    // the space you switch to (no slide when the system asks for less motion).
    let tabEls = $state<HTMLElement[]>([]);
    let pill = $state<{ left: number; top: number; width: number; height: number } | null>(null);
    $effect(() => {
        const i = spaces.list.findIndex((s) => s.id === spaces.currentId);
        const el = tabEls[i];
        if (!el) return;
        const place = () =>
            (pill = { left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight });
        place();
        const observer = new ResizeObserver(place);
        observer.observe(el);
        return () => observer.disconnect();
    });

    function tabClass(active: boolean) {
        if (compact) {
            // Every space shows its name, as in the sidebar; long names are cut
            // and the tooltip shows the full one.
            return active
                ? "relative flex min-w-0 max-w-40 items-center gap-1.5 rounded-full px-2.5 py-1 font-medium"
                : "relative flex min-w-0 max-w-32 items-center gap-1.5 rounded-full px-2.5 py-1 text-muted-foreground hover:bg-accent hover:text-foreground";
        }
        return active
            ? "relative flex min-w-0 flex-1 items-center gap-1.5 rounded px-2 py-1 font-semibold"
            : "relative flex min-w-0 flex-1 items-center gap-1.5 rounded px-2 py-1 text-muted-foreground hover:bg-accent hover:text-foreground";
    }
</script>

{#if asTabs}
    <ContextMenu.Root>
        <ContextMenu.Trigger>
            <div
                role="tablist"
                aria-label="Spaces"
                class={compact
                    ? "relative flex items-center gap-0.5 rounded-full border bg-background/75 p-1 text-sm shadow-sm backdrop-blur"
                    : "relative flex items-center gap-0.5 rounded-md border p-0.5 text-sm"}
            >
                {#if pill}
                    <span
                        aria-hidden="true"
                        class="pointer-events-none absolute bg-accent transition-all duration-200 ease-out motion-reduce:transition-none"
                        class:rounded-full={compact}
                        class:rounded={!compact}
                        style:left="{pill.left}px"
                        style:top="{pill.top}px"
                        style:width="{pill.width}px"
                        style:height="{pill.height}px"
                    ></span>
                {/if}
                {#each spaces.list as space, i (space.id)}
                    {@const active = space.id === spaces.currentId}
                    <button
                        role="tab"
                        aria-selected={active}
                        title="{space.name} (Alt+{i + 1})"
                        onclick={() => switchSpace(space.id)}
                        oncontextmenu={() => (menuSpace = space)}
                        bind:this={tabEls[i]}
                        class={tabClass(active)}
                    >
                        <span class="size-2.5 shrink-0 rounded-full" style:background={space.color}></span>
                        <span class="truncate">{space.name}</span>
                    </button>
                {/each}
                <button
                    onclick={newSpace}
                    oncontextmenu={() => (menuSpace = null)}
                    aria-label="New space"
                    title="New space"
                    class="grid shrink-0 place-items-center rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                    class:rounded-full={compact}
                >
                    <PlusIcon class="size-3.5" />
                </button>
            </div>
        </ContextMenu.Trigger>

        <ContextMenu.Content class="w-48">
            {#if menuSpace}
                {@const space = menuSpace}
                <ContextMenu.Label class="flex items-center gap-2">
                    <span class="size-2.5 rounded-full" style:background={space.color}></span>
                    {space.name}
                </ContextMenu.Label>
                <ContextMenu.Separator />
                <ContextMenu.Item
                    onSelect={() => askName("Rename space", space.name, (name) => renameSpace(space.id, name))}
                >
                    Rename…
                </ContextMenu.Item>
                <ContextMenu.Sub>
                    <ContextMenu.SubTrigger>Colour</ContextMenu.SubTrigger>
                    <ContextMenu.SubContent class="flex gap-1.5 p-2">
                        {#each SPACE_COLORS as color (color)}
                            <button
                                aria-label="Use colour {color}"
                                onclick={() => recolorSpace(space.id, color)}
                                class="size-5 rounded-full border-2"
                                class:border-foreground={space.color === color}
                                class:border-transparent={space.color !== color}
                                style:background={color}
                            ></button>
                        {/each}
                    </ContextMenu.SubContent>
                </ContextMenu.Sub>
                <ContextMenu.Separator />
                <ContextMenu.Item
                    class="text-destructive"
                    disabled={spaces.list.length <= 1}
                    onSelect={() => remove(space)}
                >
                    Delete
                </ContextMenu.Item>
            {:else}
                <ContextMenu.Item onSelect={newSpace}>New space</ContextMenu.Item>
            {/if}
        </ContextMenu.Content>
    </ContextMenu.Root>

    <EditBookmarkDialog
        bind:open={nameOpen}
        heading={nameDialog.heading}
        title={nameDialog.title}
        url={null}
        onsave={nameDialog.save}
    />
{:else}
    <SpaceMenu triggerClass={menuClass} {extra} />
{/if}
