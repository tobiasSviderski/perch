<script lang="ts">
    // The time in a few cities. The pencil adds or removes cities.
    import PencilIcon from "@lucide/svelte/icons/pencil";
    import XIcon from "@lucide/svelte/icons/x";
    import type { WidgetProps } from "$lib/widgets/types";

    let { item, setData }: WidgetProps = $props();

    const CITIES: Record<string, string> = {
        "Europe/London": "London",
        "Europe/Prague": "Prague",
        "Europe/Berlin": "Berlin",
        "Europe/Paris": "Paris",
        "America/New_York": "New York",
        "America/Chicago": "Chicago",
        "America/Los_Angeles": "Los Angeles",
        "America/Sao_Paulo": "São Paulo",
        "Asia/Dubai": "Dubai",
        "Asia/Kolkata": "Delhi",
        "Asia/Shanghai": "Shanghai",
        "Asia/Seoul": "Seoul",
        "Asia/Tokyo": "Tokyo",
        "Australia/Sydney": "Sydney",
        UTC: "UTC",
    };

    const zones = $derived(
        (item.data?.zones as string[] | undefined) ?? ["Europe/London", "America/New_York", "Asia/Tokyo"],
    );
    let editing = $state(false);

    let now = $state(new Date());
    $effect(() => {
        const timer = setInterval(() => (now = new Date()), 1000 * 15);
        return () => clearInterval(timer);
    });

    const dayKey = (zone?: string) =>
        new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

    function timeIn(zone: string) {
        return now.toLocaleTimeString([], { timeZone: zone, hour: "2-digit", minute: "2-digit" });
    }

    // "+1" / "−1" when it's already tomorrow or still yesterday there.
    function dayShift(zone: string) {
        const there = dayKey(zone);
        const here = dayKey();
        return there === here ? "" : there > here ? "+1" : "−1";
    }
</script>

<div class="flex h-full flex-col gap-1 text-sm">
    {#each zones as zone (zone)}
        <div class="flex items-center gap-2">
            <span class="min-w-0 flex-1 truncate text-muted-foreground">{CITIES[zone] ?? zone}</span>
            <span class="font-semibold tabular-nums">{timeIn(zone)}</span>
            <span class="w-5 text-xs text-muted-foreground">{dayShift(zone)}</span>
            {#if editing}
                <button
                    onclick={() => setData({ zones: zones.filter((z) => z !== zone) })}
                    aria-label="Remove {CITIES[zone] ?? zone}"
                    class="rounded p-0.5 hover:bg-accent"
                >
                    <XIcon class="size-3.5" />
                </button>
            {/if}
        </div>
    {/each}
    <div class="mt-auto flex items-center justify-end gap-1">
        {#if editing}
            <select
                aria-label="Add a city"
                class="min-w-0 flex-1 rounded border bg-background px-1 py-0.5 text-xs"
                onchange={(e) => {
                    const zone = e.currentTarget.value;
                    if (zone && !zones.includes(zone)) setData({ zones: [...zones, zone] });
                    e.currentTarget.value = "";
                }}
            >
                <option value="">Add a city…</option>
                {#each Object.entries(CITIES).filter(([z]) => !zones.includes(z)) as [zone, city] (zone)}
                    <option value={zone}>{city}</option>
                {/each}
            </select>
        {/if}
        <button
            onclick={() => (editing = !editing)}
            aria-label={editing ? "Done editing cities" : "Edit cities"}
            class="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
            <PencilIcon class="size-3.5" />
        </button>
    </div>
</div>
