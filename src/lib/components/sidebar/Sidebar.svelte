<script lang="ts">
    import { settings, saveSettings } from "$lib/settings.svelte";
    import LibraryView from "./LibraryView.svelte";
    import NestView from "./NestView.svelte";
    import SidebarFooter from "./SidebarFooter.svelte";

    type Props = {
        nodes: Browser.bookmarks.BookmarkTreeNode[];
        open: boolean;
        width?: number;
        onclose: () => void;
    };

    let { nodes, open, width = $bindable(256), onclose }: Props = $props();

    const MIN = 160;
    const MAX = 512;

    function startDrag(event: PointerEvent) {
        event.preventDefault();
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    }

    function drag(event: PointerEvent) {
        const handle = event.currentTarget as HTMLElement;
        if (!handle.hasPointerCapture(event.pointerId)) return;
        width = Math.min(MAX, Math.max(MIN, event.clientX));
    }

    let panel: HTMLDivElement | undefined;

    $effect(() => {
        if (settings.sidebarPinned || !open) return;

        function onPointerDown(e: PointerEvent) {
            const target = e.target as Element;
            if (panel?.contains(target)) return;
            if (
                target.closest(
                    '[data-sidebar-toggle], [role="menu"], [role="dialog"]',
                )
            )
                return;
            onclose();
        }

        function onKeyDown(e: KeyboardEvent) {
            if (e.key === "Escape" && !(e.target instanceof HTMLInputElement))
                onclose();
        }

        window.addEventListener("pointerdown", onPointerDown);
        window.addEventListener("keydown", onKeyDown);
        return () => {
            window.removeEventListener("pointerdown", onPointerDown);
            window.removeEventListener("keydown", onKeyDown);
        };
    });
</script>

<div
    bind:this={panel}
    class={settings.sidebarPinned ? 'relative shrink-0' : 'absolute inset-y-0 left-0 z-40 shadow-2xl'}
    class:hidden={!open}
    style:width="{width}px"
>
    <aside class="flex h-full flex-col border-r bg-background/80 backdrop-blur">
        <div class="min-h-0 flex-1">
            {#if settings.sidebarMode === "nest"}
                <NestView />
            {:else}
                <LibraryView {nodes} />
            {/if}
        </div>
        <SidebarFooter />
    </aside>

    <div
        role="separator"
        aria-orientation="vertical"
        class="absolute inset-y-0 -right-1 w-2 cursor-col-resize hover:bg-accent"
        onpointerdown={startDrag}
        onpointermove={drag}
        onpointerup={saveSettings}
    ></div>
</div>
