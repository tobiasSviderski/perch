<script lang="ts">
    // A focus timer. It keeps counting when you close the tab: the end time is
    // saved, not the seconds left. A short beep when it's done.
    import PlayIcon from "@lucide/svelte/icons/play";
    import PauseIcon from "@lucide/svelte/icons/pause";
    import ResetIcon from "@lucide/svelte/icons/rotate-ccw";
    import MinusIcon from "@lucide/svelte/icons/minus";
    import PlusIcon from "@lucide/svelte/icons/plus";
    import type { WidgetProps } from "$lib/widgets/types";

    let { item, setData }: WidgetProps = $props();

    const minutes = $derived(Number(item.data?.minutes ?? 25));
    const endsAt = $derived((item.data?.endsAt as number | null | undefined) ?? null);
    const pausedLeft = $derived((item.data?.left as number | null | undefined) ?? null);

    let now = $state(Date.now());
    $effect(() => {
        if (!endsAt) return;
        const timer = setInterval(() => (now = Date.now()), 250);
        return () => clearInterval(timer);
    });

    const left = $derived(endsAt ? Math.max(0, endsAt - now) : (pausedLeft ?? minutes * 60000));
    const running = $derived(!!endsAt && left > 0);
    const done = $derived(!!endsAt && left === 0);
    // mm:ss, rounding seconds up so it shows 00:01 until the very end.
    const shown = $derived.by(() => {
        const seconds = Math.ceil(left / 1000);
        return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
    });

    function start() {
        setData({ endsAt: Date.now() + (pausedLeft ?? minutes * 60000), left: null });
        now = Date.now();
    }
    function pause() {
        setData({ endsAt: null, left });
    }
    function reset() {
        setData({ endsAt: null, left: null });
    }
    function change(by: number) {
        setData({ minutes: Math.min(180, Math.max(1, minutes + by)), endsAt: null, left: null });
    }

    let beeped = false;
    $effect(() => {
        if (!done) {
            beeped = false;
            return;
        }
        if (beeped) return;
        beeped = true;
        try {
            const audio = new AudioContext();
            const tone = audio.createOscillator();
            tone.frequency.value = 880;
            tone.connect(audio.destination);
            tone.start();
            tone.stop(audio.currentTime + 0.4);
        } catch {
            // No sound allowed: the "Done" text is enough.
        }
    });

    const button = "grid size-8 place-items-center rounded-full hover:bg-accent";
</script>

<div class="flex h-full items-center justify-center gap-3">
    {#if !running && !done && pausedLeft === null}
        <button onclick={() => change(-5)} aria-label="5 minutes less" class={button}><MinusIcon class="size-4" /></button>
    {/if}
    <span class="text-3xl font-semibold tabular-nums" class:text-primary={done}>{done ? "Done" : shown}</span>
    {#if !running && !done && pausedLeft === null}
        <button onclick={() => change(5)} aria-label="5 minutes more" class={button}><PlusIcon class="size-4" /></button>
    {/if}
    {#if running}
        <button onclick={pause} aria-label="Pause" class={button}><PauseIcon class="size-4" /></button>
    {:else if !done}
        <button onclick={start} aria-label="Start" class="{button} bg-primary text-primary-foreground hover:bg-primary/90">
            <PlayIcon class="size-4" />
        </button>
    {/if}
    {#if running || done || pausedLeft !== null}
        <button onclick={reset} aria-label="Reset" class={button}><ResetIcon class="size-4" /></button>
    {/if}
</div>
