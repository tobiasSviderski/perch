<script lang="ts">
    // This month, weeks starting on Monday, today marked. Arrows page through months.
    import ChevronLeftIcon from "@lucide/svelte/icons/chevron-left";
    import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
    import type { WidgetProps } from "$lib/widgets/types";

    let {}: WidgetProps = $props();

    let today = $state(new Date());
    $effect(() => {
        const timer = setInterval(() => (today = new Date()), 60000);
        return () => clearInterval(timer);
    });

    let offset = $state(0); // months from this one
    const first = $derived(new Date(today.getFullYear(), today.getMonth() + offset, 1));
    const title = $derived(first.toLocaleDateString([], { month: "long", year: "numeric" }));

    // Monday to Sunday, in the browser's language.
    const weekdays = Array.from({ length: 7 }, (_, i) =>
        new Date(2024, 0, 1 + i).toLocaleDateString([], { weekday: "narrow" }),
    );

    const days = $derived.by(() => {
        const lead = (first.getDay() + 6) % 7;
        const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
        return [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)] as (number | null)[];
    });

    const isToday = (day: number | null) =>
        day !== null &&
        offset === 0 &&
        day === today.getDate();
</script>

<div class="flex h-full flex-col text-xs">
    <div class="mb-1 flex items-center gap-1">
        <button onclick={() => (offset -= 1)} aria-label="Previous month" class="rounded p-0.5 hover:bg-accent">
            <ChevronLeftIcon class="size-4" />
        </button>
        <button onclick={() => (offset = 0)} class="flex-1 text-center text-sm font-semibold capitalize" title="Back to this month">
            {title}
        </button>
        <button onclick={() => (offset += 1)} aria-label="Next month" class="rounded p-0.5 hover:bg-accent">
            <ChevronRightIcon class="size-4" />
        </button>
    </div>
    <div class="grid flex-1 grid-cols-7 content-start gap-y-0.5 text-center">
        {#each weekdays as d, i (i)}
            <span class="pb-0.5 text-muted-foreground">{d}</span>
        {/each}
        {#each days as day, i (i)}
            <span
                class="mx-auto grid size-6 place-items-center rounded-full tabular-nums"
                class:bg-primary={isToday(day)}
                class:text-primary-foreground={isToday(day)}
                class:font-semibold={isToday(day)}
            >
                {day ?? ""}
            </span>
        {/each}
    </div>
</div>
