<script lang="ts">
    // The frame every window shares: title bar (drag to move, double-click to
    // maximise), minimise / maximise / close, resize from every edge and corner,
    // snap to a half or maximise by dragging to the desktop's edge.
    // A kind's window passes its title and its content.
    import type { Snippet } from "svelte";
    import { windowMotion } from "$lib/motion";
    import MinusIcon from "@lucide/svelte/icons/minus";
    import MaximizeIcon from "@lucide/svelte/icons/square";
    import RestoreIcon from "@lucide/svelte/icons/copy";
    import XIcon from "@lucide/svelte/icons/x";
    import { saveSpaces } from "$lib/spaces.svelte";
    import {
        findWindow,
        closeWindow,
        bringToFront,
        zIndexOf,
        rectOf,
        halfOf,
        minimiseWindow,
        toggleMaximise,
        snapWindow,
        unsnap,
        area,
        maxRect,
        MIN_W,
        MIN_H,
    } from "$lib/windows.svelte";

    let {
        winId,
        label,
        faded = false,
        el = $bindable(null),
        title,
        extra,
        children,
    }: {
        winId: string;
        label: string;
        faded?: boolean; // see-through while something is dragged out of it
        el?: HTMLElement | null;
        title: Snippet;
        extra?: Snippet;
        children: Snippet;
    } = $props();

    const ws = $derived(findWindow(winId));
    const rect = $derived(ws ? rectOf(ws) : null);
    const maximised = $derived(ws?.mode === "maximised");

    // ---- Moving by the title bar ----

    let moving: { dx: number; dy: number } | null = null;
    // While you move or resize by hand the window follows the pointer exactly;
    // otherwise changes (snap, maximise, restore) slide.
    let byHand = $state(false);
    let snapHint = $state<"left" | "right" | "max" | null>(null);
    const hintRect = $derived(
        snapHint === "left" || snapHint === "right"
            ? halfOf(snapHint)
            : maxRect(),
    );

    function moveStart(e: PointerEvent) {
        if (!ws || e.button !== 0 || (e.target as Element).closest("button"))
            return;
        e.preventDefault();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        if (ws.mode === "maximised") {
            // A maximised window being dragged goes back to its own size, under the pointer.
            ws.mode = "normal";
            ws.x = Math.round(e.clientX - ws.w / 2);
            ws.y = Math.round(e.clientY - 16);
        } else {
            unsnap(ws, e.clientX);
        }
        moving = { dx: e.clientX - ws.x, dy: e.clientY - ws.y };
        byHand = true;
    }

    function moveOn(e: PointerEvent) {
        if (!moving || !ws) return;
        // Keep at least part of the title bar on screen.
        ws.x = Math.round(
            Math.min(
                window.innerWidth - 80,
                Math.max(80 - ws.w, e.clientX - moving.dx),
            ),
        );
        ws.y = Math.round(
            Math.min(
                window.innerHeight - 48,
                Math.max(0, e.clientY - moving.dy),
            ),
        );
        // At an edge of the desktop: show where it would snap.
        snapHint =
            e.clientX <= area.x + 12
                ? "left"
                : e.clientX >= area.x + area.w - 12
                  ? "right"
                  : e.clientY <= area.y + 8
                    ? "max"
                    : null;
    }

    function moveEnd() {
        if (!moving || !ws) return;
        moving = null;
        byHand = false;
        if (snapHint === "left" || snapHint === "right")
            snapWindow(ws, snapHint);
        else if (snapHint === "max") toggleMaximise(ws);
        else saveSpaces();
        snapHint = null;
    }

    // ---- Resizing from an edge or corner ----
    // `dir` names the edges that move: n, s, e, w, or a corner such as "se".

    let resizing: {
        dir: string;
        x: number;
        y: number;
        start: { x: number; y: number; w: number; h: number };
    } | null = null;

    function resizeStart(e: PointerEvent, dir: string) {
        if (!ws || e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        ws.prev = undefined; // a resized window is no longer snapped
        byHand = true;
        resizing = {
            dir,
            x: e.clientX,
            y: e.clientY,
            start: { x: ws.x, y: ws.y, w: ws.w, h: ws.h },
        };
    }

    function resizeOn(e: PointerEvent) {
        if (!resizing || !ws) return;
        const { dir, start } = resizing;
        const dx = e.clientX - resizing.x;
        const dy = e.clientY - resizing.y;
        if (dir.includes("e")) ws.w = Math.round(Math.max(MIN_W, start.w + dx));
        if (dir.includes("s")) ws.h = Math.round(Math.max(MIN_H, start.h + dy));
        if (dir.includes("w")) {
            const w = Math.round(Math.max(MIN_W, start.w - dx));
            ws.x = start.x + start.w - w;
            ws.w = w;
        }
        if (dir.includes("n")) {
            const h = Math.round(Math.max(MIN_H, start.h - dy));
            ws.y = Math.max(0, start.y + start.h - h);
            ws.h = start.y + start.h - ws.y;
        }
    }

    function resizeEnd() {
        if (!resizing) return;
        resizing = null;
        byHand = false;
        saveSpaces();
    }

    const handles = [
        { dir: "n", cls: "top-0 left-3 right-3 h-1.5 cursor-ns-resize" },
        { dir: "s", cls: "bottom-0 left-3 right-3 h-1.5 cursor-ns-resize" },
        { dir: "e", cls: "right-0 top-3 bottom-3 w-1.5 cursor-ew-resize" },
        { dir: "w", cls: "left-0 top-3 bottom-3 w-1.5 cursor-ew-resize" },
        { dir: "ne", cls: "top-0 right-0 size-3 cursor-nesw-resize" },
        { dir: "nw", cls: "top-0 left-0 size-3 cursor-nwse-resize" },
        { dir: "se", cls: "bottom-0 right-0 size-3 cursor-nwse-resize" },
        { dir: "sw", cls: "bottom-0 left-0 size-3 cursor-nesw-resize" },
    ];

    const buttonClass =
        "grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground";
</script>

{#if ws && rect}
    {#if snapHint}
        <!-- Where the window will go if dropped here -->
        <div
            class="pointer-events-none fixed z-[39] rounded-2xl border-2 border-primary/60 bg-primary/10"
            style:left="{hintRect.x}px"
            style:top="{hintRect.y}px"
            style:width="{hintRect.w}px"
            style:height="{hintRect.h}px"
        ></div>
    {/if}

    <div class="pointer-events-none fixed inset-0" style:z-index={zIndexOf(ws)}>
        <div
            bind:this={el}
            role="dialog"
            aria-modal="false"
            aria-label={label}
            transition:windowMotion|global={{ winId }}
            class="absolute flex flex-col gap-3 rounded-2xl border bg-background/85 p-5 shadow-2xl backdrop-blur-xl motion-reduce:transition-none {byHand
                ? 'transition-opacity'
                : 'transition-[left,top,width,height,opacity] duration-200 ease-out'}"
            style:left="{rect.x}px"
            style:top="{rect.y}px"
            style:width="{rect.w}px"
            style:height="{rect.h}px"
            class:pointer-events-auto={!faded}
            class:opacity-25={faded}
            onpointerdowncapture={() => bringToFront(ws)}
        >
            <header
                role="presentation"
                class="-mx-2 -mt-2 flex cursor-grab items-center gap-2 rounded-lg px-2 pt-2 select-none active:cursor-grabbing"
                onpointerdown={moveStart}
                onpointermove={moveOn}
                onpointerup={moveEnd}
                onpointercancel={moveEnd}
                ondblclick={(e) =>
                    !(e.target as Element).closest("button") &&
                    toggleMaximise(ws)}
            >
                <h2
                    class="flex min-w-0 flex-1 flex-wrap items-center gap-1 text-lg font-semibold"
                >
                    {@render title()}
                </h2>
                {@render extra?.()}
                <div class="flex items-center">
                    <button
                        onclick={() => minimiseWindow(ws)}
                        aria-label="Minimise"
                        title="Minimise"
                        class={buttonClass}
                    >
                        <MinusIcon class="size-4" />
                    </button>
                    <button
                        onclick={() => toggleMaximise(ws)}
                        aria-label={maximised ? "Restore" : "Maximise"}
                        title={maximised ? "Restore" : "Maximise"}
                        class={buttonClass}
                    >
                        {#if maximised}<RestoreIcon
                                class="size-3.5"
                            />{:else}<MaximizeIcon class="size-3.5" />{/if}
                    </button>
                    <button
                        onclick={() => closeWindow(winId)}
                        aria-label="Close"
                        title="Close"
                        class={buttonClass}
                    >
                        <XIcon class="size-4" />
                    </button>
                </div>
            </header>

            {@render children()}

            {#if !maximised}
                {#each handles as h (h.dir)}
                    <div
                        role="presentation"
                        class="absolute {h.cls}"
                        onpointerdown={(e) => resizeStart(e, h.dir)}
                        onpointermove={resizeOn}
                        onpointerup={resizeEnd}
                        onpointercancel={resizeEnd}
                    ></div>
                {/each}
            {/if}
        </div>
    </div>
{/if}
