<script lang="ts">
    // Shown while any window is open. Left: the spaces (when the sidebar is
    // closed). Then one button per open window, in its kind's symbol.
    // Click: the launch rule (open → front → minimise). Middle-click: close.
    import * as ContextMenu from "$lib/components/ui/context-menu/index.js";
    import SpaceSwitcher from "./sidebar/SpaceSwitcher.svelte";
    import { settings } from "$lib/settings.svelte";
    import { bookmarks } from "$lib/bookmarks/store.svelte";
    import { indexTree } from "$lib/bookmarks/view";
    import { kindOf } from "$lib/kinds/registry";
    import {
        windows,
        launch,
        isFront,
        closeWindow,
        minimiseWindow,
        toggleMaximise,
        area,
        TASKBAR_H,
    } from "$lib/windows.svelte";
    import type { WindowState } from "$lib/spaces.svelte";
    import { fly, scale } from "svelte/transition";
    import { calm, bump } from "$lib/motion";

    const index = $derived(indexTree(bookmarks.roots));

    // The window whose button was right-clicked.
    let menuFor = $state<WindowState | null>(null);
</script>

<div
    role="toolbar"
    transition:fly|global={{ y: 24, duration: calm() ? 0 : 180 }}
    aria-label="Taskbar"
    class="fixed z-[39] flex items-center gap-1 rounded-2xl border bg-background/75 p-1.5 shadow-lg backdrop-blur-xl"
    style:left="{area.x + 8}px"
    style:width="{area.w - 16}px"
    style:bottom="8px"
    style:height="{TASKBAR_H - 12}px"
>
    {#if !settings.sidebarOpen}
        <div class="mr-1 border-r pr-2">
            <SpaceSwitcher
                compact
                menuClass="flex max-w-48 items-center gap-2 rounded-full px-2.5 py-1 text-sm font-medium hover:bg-accent"
            />
        </div>
    {/if}

    <ContextMenu.Root>
        <ContextMenu.Trigger class="flex h-full min-w-0 flex-1 items-center gap-1">
            {#each windows() as w (w.id)}
                {@const node = index.get(w.target)}
                {@const kind = node ? kindOf(node) : null}
                {#if node && kind}
                    {@const front = isFront(w)}
                    <button
                        data-taskbar-win={w.id}
                        in:scale={{ start: 0.7, duration: calm() ? 0 : 160 }}
                        title={node.title}
                        onclick={() => launch(w.target)}
                        onauxclick={(e) => e.button === 1 && closeWindow(w.id)}
                        oncontextmenu={() => (menuFor = w)}
                        class="relative flex h-full max-w-52 min-w-0 items-center gap-2 rounded-xl px-3 text-sm transition-colors hover:bg-accent"
                        class:bg-accent={front}
                        class:font-medium={front}
                        class:opacity-55={w.mode === "minimised"}
                    >
                        <kind.Glyph {node} size={16} />
                        <span class="truncate">{node.title}</span>
                        {#if kind.status?.(node)}
                            <span class="shrink-0 text-xs text-muted-foreground">
                                {#key kind.status(node)}<span class="inline-block" in:bump>{kind.status(node)}</span>{/key}
                            </span>
                        {/if}
                        {#if front}
                            <!-- a small bar under the window in front -->
                            <span class="absolute inset-x-3 -bottom-1 h-0.5 rounded-full bg-primary"></span>
                        {/if}
                    </button>
                {/if}
            {/each}
        </ContextMenu.Trigger>

        <ContextMenu.Content class="w-44">
            {#if menuFor}
                {@const w = menuFor}
                {#if w.mode === "minimised"}
                    <ContextMenu.Item onSelect={() => launch(w.target)}>Restore</ContextMenu.Item>
                {:else}
                    <ContextMenu.Item onSelect={() => minimiseWindow(w)}>Minimise</ContextMenu.Item>
                {/if}
                <ContextMenu.Item onSelect={() => toggleMaximise(w)}>
                    {w.mode === "maximised" ? "Restore size" : "Maximise"}
                </ContextMenu.Item>
                <ContextMenu.Separator />
                <ContextMenu.Item onSelect={() => closeWindow(w.id)}>Close</ContextMenu.Item>
            {/if}
        </ContextMenu.Content>
    </ContextMenu.Root>
</div>
