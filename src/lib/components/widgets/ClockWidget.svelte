<script lang="ts">
    // The time and date. 24-hour by default (right-click to change).
    import type { WidgetProps } from "$lib/widgets/types";

    let { item }: WidgetProps = $props();

    let now = $state(new Date());
    $effect(() => {
        const timer = setInterval(() => (now = new Date()), 1000);
        return () => clearInterval(timer);
    });

    const h24 = $derived(item.data?.h24 !== false);
    const wide = $derived((item.w ?? 1) > 1);
    const time = $derived(now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: !h24 }));
    const date = $derived(
        now.toLocaleDateString([], { weekday: wide ? "long" : "short", day: "numeric", month: wide ? "long" : "short" }),
    );
</script>

<div class="flex h-full flex-col items-center justify-center text-center">
    <span class="leading-none font-semibold tabular-nums" class:text-4xl={wide} class:text-2xl={!wide}>{time}</span>
    <span class="mt-1.5 text-xs text-muted-foreground">{date}</span>
</div>
