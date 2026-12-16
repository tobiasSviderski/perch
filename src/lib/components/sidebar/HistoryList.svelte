<script lang="ts">
    // Nest › History: recently visited pages with a filter box, a time range
    // and three ways to sort. The filter and highlighting reuse the Library's.
    // Firefox's history permission is optional: Perch asks only when you press Allow.
    import { SvelteSet } from "svelte/reactivity";
    import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
    import PinIcon from "@lucide/svelte/icons/pin";
    import CheckIcon from "@lucide/svelte/icons/check";
    import SearchIcon from "@lucide/svelte/icons/search";
    import CalendarIcon from "@lucide/svelte/icons/calendar";
    import ArrowDownWideNarrowIcon from "@lucide/svelte/icons/arrow-down-wide-narrow";
    import BookmarkIcon from "./BookmarkIcon.svelte";
    import { bookmarkFor } from "$lib/bookmarks/api";
    import { matches, splitMatch } from "$lib/bookmarks/view";
    import { currentSpace, saveItem } from "$lib/spaces.svelte";
    import { settings } from "$lib/settings.svelte";
    import { hostOf } from "$lib/icons.svelte";

    type HistoryItem = Browser.history.HistoryItem;
    type Sort = "day" | "visits" | "site";

    const DAY_MS = 24 * 60 * 60 * 1000;

    const RANGES = [
        { days: 1, label: "Today" },
        { days: 7, label: "Last 7 days" },
        { days: 30, label: "Last 30 days" },
        { days: 90, label: "Last 90 days" },
    ];
    const SORTS: { id: Sort; label: string }[] = [
        { id: "day", label: "By day" },
        { id: "visits", label: "Most visited" },
        { id: "site", label: "By site" },
    ];

    let allowed = $state<boolean | null>(null);
    let items = $state<HistoryItem[]>([]);
    let range = $state(7);
    let sort = $state<Sort>("day");
    let filter = $state("");
    const kept = new SvelteSet<string>();

    function startOfToday() {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        return d.getTime();
    }

    async function load(days: number) {
        const startTime = days === 1 ? startOfToday() : Date.now() - days * DAY_MS;
        items = await browser.history.search({
            text: "",
            startTime,
            maxResults: days > 7 ? 2000 : 500,
        });
    }

    // Check once whether the permission was already given.
    $effect(() => {
        browser.permissions.contains({ permissions: ["history"] }).then((ok) => (allowed = ok));
    });

    // While allowed: load for the chosen range, and refresh when you visit a page.
    $effect(() => {
        if (!allowed) return;
        const days = range;
        load(days);
        let timer: ReturnType<typeof setTimeout> | undefined;
        const soon = () => {
            clearTimeout(timer);
            timer = setTimeout(() => load(days), 500);
        };
        browser.history.onVisited.addListener(soon);
        return () => {
            clearTimeout(timer);
            browser.history.onVisited.removeListener(soon);
        };
    });

    // Must run straight from the button click: Firefox only shows the
    // permission prompt in response to something the user did.
    async function allow() {
        allowed = await browser.permissions.request({ permissions: ["history"] });
    }

    function dayLabel(time: number) {
        const day = new Date(time);
        day.setHours(0, 0, 0, 0);
        const diff = Math.round((startOfToday() - day.getTime()) / DAY_MS);
        if (diff === 0) return "Today";
        if (diff === 1) return "Yesterday";
        return day.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
    }

    const clock = (time: number) =>
        new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    const siteOf = (url?: string) => hostOf(url).replace(/^www\./, "");

    // Web pages only, matching the filter in the title or the address.
    const shown = $derived(
        items.filter(
            (i) =>
                /^https?:/.test(i.url ?? "") &&
                (matches(i.title ?? "", filter) || matches(i.url ?? "", filter)),
        ),
    );

    // Firefox returns the newest visits first, so grouping in that order
    // keeps both the groups and the pages inside them newest first.
    const groups = $derived.by(() => {
        if (sort === "visits") {
            const byCount = [...shown].sort((a, b) => (b.visitCount ?? 0) - (a.visitCount ?? 0));
            return [{ label: "Most visited", items: byCount }];
        }
        const map = new Map<string, HistoryItem[]>();
        for (const item of shown) {
            const key = sort === "site" ? siteOf(item.url) : dayLabel(item.lastVisitTime ?? 0);
            map.set(key, [...(map.get(key) ?? []), item]);
        }
        return [...map.entries()].map(([label, list]) => ({ label, items: list }));
    });

    const rangeLabel = $derived(RANGES.find((r) => r.days === range)?.label ?? "");
    const sortLabel = $derived(SORTS.find((s) => s.id === sort)?.label ?? "");

    // Same "open in" setting as bookmarks.
    function open(e: MouseEvent, url: string) {
        if (settings.openIn === "same") return;
        if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        browser.tabs.create({ url, active: settings.openIn === "new" });
    }

    async function keep(item: HistoryItem) {
        if (!item.url) return;
        const bookmark = await bookmarkFor(item.url, item.title ?? "");
        if (!bookmark) return;
        saveItem(bookmark.id);
        kept.add(item.url);
    }
</script>

{#snippet label(text: string)}
    {#each splitMatch(text, filter) as part}
        {#if part.match}<mark class="rounded-sm bg-primary/25 text-foreground">{part.text}</mark>{:else}{part.text}{/if}
    {/each}
{/snippet}

{#if allowed === false}
    <div class="m-1 flex flex-col gap-2 rounded-lg border p-3 text-sm">
        <p>
            History needs Firefox's permission to read your browsing history. It stays on
            this computer and is never sent anywhere.
        </p>
        <button
            onclick={allow}
            class="self-start rounded bg-primary px-3 py-1 text-sm text-primary-foreground"
        >
            Allow history
        </button>
        <p class="text-xs text-muted-foreground">
            You can take it back any time in Firefox › Add-ons › Perch › Permissions.
        </p>
    </div>
{:else if allowed}
    <label class="mx-1 mb-2 flex items-center gap-2 rounded border bg-background px-2 py-1 text-sm">
        <SearchIcon class="size-3.5 shrink-0 text-muted-foreground" />
        <input
            bind:value={filter}
            onkeydown={(e) => e.key === "Escape" && (filter = "")}
            placeholder="Filter history"
            aria-label="Filter history"
            class="min-w-0 flex-1 bg-transparent outline-none"
        />
    </label>

    <div class="mx-1 mb-1 flex items-center gap-1 border-b pb-2">
        <DropdownMenu.Root>
            <DropdownMenu.Trigger
                class="flex items-center gap-1.5 rounded px-2 py-1 text-sm hover:bg-accent"
                title="Time range"
            >
                <CalendarIcon class="size-3.5" />
                {rangeLabel}
            </DropdownMenu.Trigger>
            <DropdownMenu.Content class="w-44" align="start">
                <DropdownMenu.RadioGroup value={String(range)} onValueChange={(v) => (range = Number(v))}>
                    {#each RANGES as r (r.days)}
                        <DropdownMenu.RadioItem value={String(r.days)}>{r.label}</DropdownMenu.RadioItem>
                    {/each}
                </DropdownMenu.RadioGroup>
            </DropdownMenu.Content>
        </DropdownMenu.Root>

        <DropdownMenu.Root>
            <DropdownMenu.Trigger
                class="flex items-center gap-1.5 rounded px-2 py-1 text-sm hover:bg-accent"
                title="Sort"
            >
                <ArrowDownWideNarrowIcon class="size-3.5" />
                {sortLabel}
            </DropdownMenu.Trigger>
            <DropdownMenu.Content class="w-44" align="start">
                <DropdownMenu.RadioGroup value={sort} onValueChange={(v) => (sort = v as Sort)}>
                    {#each SORTS as s (s.id)}
                        <DropdownMenu.RadioItem value={s.id}>{s.label}</DropdownMenu.RadioItem>
                    {/each}
                </DropdownMenu.RadioGroup>
            </DropdownMenu.Content>
        </DropdownMenu.Root>
    </div>

    {#if groups.length === 0 || shown.length === 0}
        <p class="px-2 py-4 text-sm text-muted-foreground">
            {filter.trim() ? `No pages match "${filter}".` : "No pages visited in this time."}
        </p>
    {/if}

    {#each groups as group (group.label)}
        <p class="flex items-baseline gap-1 px-2 pt-2 pb-1 text-xs font-semibold text-muted-foreground">
            <span class="truncate">{group.label}</span>
            {#if sort === "site"}<span class="font-normal">{group.items.length}</span>{/if}
        </p>
        {#each group.items as item (item.id)}
            {@const isKept = !!item.url && kept.has(item.url)}
            {@const titleText = item.title || item.url || ""}
            <div class="group flex items-center gap-1 rounded px-1.5 py-1 hover:bg-accent">
                <a
                    href={item.url}
                    title={titleText}
                    onclick={(e) => open(e, item.url!)}
                    class="flex min-w-0 flex-1 items-center gap-2"
                >
                    <BookmarkIcon url={item.url} title={item.title} />
                    <span class="min-w-0 flex-1">
                        <span class="block truncate text-sm">{@render label(titleText)}</span>
                        <span class="block truncate text-xs text-muted-foreground">{@render label(siteOf(item.url))}</span>
                    </span>
                    <span class="shrink-0 text-xs text-muted-foreground">
                        {#if sort === "visits"}
                            {item.visitCount ?? 0}×
                        {:else if sort === "site" && range > 1}
                            {dayLabel(item.lastVisitTime ?? 0) === "Today" ? clock(item.lastVisitTime ?? 0) : dayLabel(item.lastVisitTime ?? 0)}
                        {:else}
                            {clock(item.lastVisitTime ?? 0)}
                        {/if}
                    </span>
                </a>
                <button
                    onclick={() => keep(item)}
                    aria-label={isKept ? `Kept in ${currentSpace().name}` : `Keep in ${currentSpace().name}`}
                    title={isKept ? `Kept in ${currentSpace().name}` : `Keep in ${currentSpace().name}`}
                    class={isKept
                        ? "rounded p-1 text-primary"
                        : "rounded p-1 text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-background focus:opacity-100"}
                >
                    {#if isKept}
                        <CheckIcon class="size-3.5" />
                    {:else}
                        <PinIcon class="size-3.5" />
                    {/if}
                </button>
            </div>
        {/each}
    {/each}
{/if}
