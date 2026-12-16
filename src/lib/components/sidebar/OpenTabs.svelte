<script lang="ts">
    // Nest › Open: every open tab, by window and tab group. Click to switch to
    // it, the pin keeps it in the current space, the cross closes it.
    // Tick several (or a whole group) to send them to a collection, for
    // example a reading Queue, or to save them as a Session.
    import { SvelteSet } from "svelte/reactivity";
    import XIcon from "@lucide/svelte/icons/x";
    import PinIcon from "@lucide/svelte/icons/pin";
    import CheckIcon from "@lucide/svelte/icons/check";
    import BookmarkIcon from "./BookmarkIcon.svelte";
    import { bookmarkFor } from "$lib/bookmarks/api";
    import { currentSpace, saveItem } from "$lib/spaces.svelte";
    import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
    import { bookmarks } from "$lib/bookmarks/store.svelte";
    import { indexTree } from "$lib/bookmarks/view";
    import { collectionKinds, kindIdOf, setKind } from "$lib/kinds/collections.svelte";
    import { KIND_LOOKS } from "$lib/kinds/badges";
    import { canSave, saveTabs } from "$lib/quicksave";
    import { recordAsOne } from "$lib/bookmarks/history.svelte";
    import { hostOf } from "$lib/icons.svelte";

    type Tab = Browser.tabs.Tab & { groupId?: number };
    type Group = { id: number; title?: string; color?: string; collapsed?: boolean };

    let tabs = $state<Tab[]>([]);
    let thisWindow = $state<number | undefined>();
    const kept = new SvelteSet<string>();

    async function load() {
        const [all, win] = await Promise.all([
            browser.tabs.query({}),
            browser.windows.getCurrent(),
        ]);
        // Perch's own tabs (this new-tab page) are left out.
        const own = browser.runtime.getURL("/");
        tabs = all.filter((t) => !t.url?.startsWith(own));
        thisWindow = win.id;
        try {
            // Group names and colours (Firefox 139+).
            const api = (browser as unknown as { tabGroups?: { query(q: object): Promise<Group[]> } }).tabGroups;
            const list = (await api?.query({})) ?? [];
            groups = new Map(list.map((g) => [g.id, g]));
        } catch {
            groups = new Map();
        }
        // Closed tabs leave the selection.
        for (const id of selected) if (!tabs.some((t) => t.id === id)) selected.delete(id);
    }

    let groups = $state(new Map<number, Group>());
    const selected = new SvelteSet<number>();

    // Load once, then again whenever tabs change (debounced like the bookmark tree).
    $effect(() => {
        load();
        let timer: ReturnType<typeof setTimeout> | undefined;
        const soon = () => {
            clearTimeout(timer);
            timer = setTimeout(load, 150);
        };
        browser.tabs.onCreated.addListener(soon);
        browser.tabs.onRemoved.addListener(soon);
        browser.tabs.onUpdated.addListener(soon);
        browser.tabs.onActivated.addListener(soon);
        browser.tabs.onMoved.addListener(soon);
        browser.tabs.onAttached.addListener(soon);
        const tg = (browser as unknown as { tabGroups?: { onUpdated?: { addListener(f: () => void): void; removeListener(f: () => void): void } } }).tabGroups;
        tg?.onUpdated?.addListener(soon);
        return () => {
            tg?.onUpdated?.removeListener(soon);
            clearTimeout(timer);
            browser.tabs.onCreated.removeListener(soon);
            browser.tabs.onRemoved.removeListener(soon);
            browser.tabs.onUpdated.removeListener(soon);
            browser.tabs.onActivated.removeListener(soon);
            browser.tabs.onMoved.removeListener(soon);
            browser.tabs.onAttached.removeListener(soon);
        };
    });

    // This window first, then the others.
    const windows = $derived.by(() => {
        const byWindow = new Map<number, Tab[]>();
        for (const t of tabs) {
            const id = t.windowId ?? -1;
            byWindow.set(id, [...(byWindow.get(id) ?? []), t]);
        }
        return [...byWindow.entries()]
            .sort(([a], [b]) => Number(b === thisWindow) - Number(a === thisWindow))
            .map(([id, list]) => ({
                id,
                label: id === thisWindow ? "This window" : "Another window",
                tabs: list,
                runs: runsOf(list),
            }));
    });

    // Tabs in order, with each tab group's tabs kept together under its name.
    function runsOf(list: Tab[]) {
        const runs: { group: number; tabs: Tab[] }[] = [];
        for (const t of list) {
            const g = t.groupId ?? -1;
            const last = runs.at(-1);
            if (last && last.group === g) last.tabs.push(t);
            else runs.push({ group: g, tabs: [t] });
        }
        return runs;
    }

    const groupColor: Record<string, string> = {
        grey: "#9e9e9e", blue: "#3b82f6", red: "#ef4444", yellow: "#eab308", green: "#22c55e",
        pink: "#ec4899", purple: "#a855f7", cyan: "#06b6d4", orange: "#f97316",
    };

    // ---- Several tabs at once ----

    const picked = $derived(tabs.filter((t) => t.id !== undefined && selected.has(t.id)));
    const pickable = (t: Tab) => canSave(t.url) && t.id !== undefined;

    function toggle(t: Tab) {
        if (t.id === undefined) return;
        if (selected.has(t.id)) selected.delete(t.id);
        else selected.add(t.id);
    }

    function toggleAll(list: Tab[]) {
        const ids = list.filter(pickable).map((t) => t.id!);
        const all = ids.every((id) => selected.has(id));
        for (const id of ids) all ? selected.delete(id) : selected.add(id);
    }

    // Where they can go: this space's collections and folders, collections first.
    const index = $derived(indexTree(bookmarks.roots));
    const destinations = $derived.by(() => {
        const inbox = Object.keys(collectionKinds).find((id) => collectionKinds[id] === "inbox");
        const ids = [...new Set([...(inbox ? [inbox] : []), ...currentSpace().ungrouped])];
        return ids
            .map((id) => index.get(id))
            .filter((n) => !!n && !n.url && kindIdOf(n.id) !== "smart")
            .map((n) => ({ node: n!, kind: kindIdOf(n!.id) }))
            .sort((a, b) => Number(a.kind === "folder") - Number(b.kind === "folder"));
    });

    let closeAfter = $state(false);
    let note = $state("");

    function say(text: string) {
        note = text;
        setTimeout(() => (note = ""), 2500);
    }

    async function finish(list: Tab[], message: string) {
        if (closeAfter) await browser.tabs.remove(list.map((t) => t.id!).filter((id) => id !== undefined));
        selected.clear();
        say(message);
    }

    async function sendTo(folder: Browser.bookmarks.BookmarkTreeNode, list = picked) {
        await recordAsOne(`Saved ${list.length} tabs to ${folder.title}`, async () => {
            await saveTabs(list, folder.id);
        });
        await finish(list, `Saved ${list.length} to ${folder.title}`);
    }

    async function saveSession(list = picked, name?: string) {
        const date = new Date().toLocaleDateString(undefined, { day: "numeric", month: "short" });
        const title = name || `Tabs, ${date}`;
        const folder = await browser.bookmarks.create({ parentId: "unfiled_____", title });
        await saveTabs(list, folder.id);
        setKind(folder.id, "session");
        saveItem(folder.id);
        await finish(list, `Saved as the Session “${title}”`);
    }

    const canKeep = (url?: string) => !!url && /^https?:/.test(url);
    const showFavicon = (url?: string) => !!url && /^(https?|data):/.test(url);

    function focus(tab: Tab) {
        if (tab.id !== undefined) browser.tabs.update(tab.id, { active: true });
        if (tab.windowId !== undefined) browser.windows.update(tab.windowId, { focused: true });
    }

    // Drag a tab onto another to reorder it, also across windows.
    let dragTab: Tab | null = null;
    let dropTab = $state<{ id: number; where: "before" | "after" } | null>(null);

    function lineFor(id: number | undefined) {
        if (dropTab?.id !== id) return undefined;
        return dropTab?.where === "before"
            ? "inset 0 2px 0 var(--primary)"
            : "inset 0 -2px 0 var(--primary)";
    }

    function onDragOver(e: DragEvent, target: Tab) {
        if (!dragTab || dragTab.id === target.id || target.id === undefined) return;
        e.preventDefault();
        const { top, height } = (e.currentTarget as HTMLElement).getBoundingClientRect();
        dropTab = { id: target.id, where: e.clientY - top < height / 2 ? "before" : "after" };
    }

    async function onDrop(e: DragEvent, target: Tab) {
        e.preventDefault();
        const moving = dragTab;
        const where = dropTab?.where;
        dragTab = null;
        dropTab = null;
        if (!moving?.id || !where || target.windowId === undefined) return;
        let index = target.index + (where === "after" ? 1 : 0);
        // Same rule as bookmarks: moving down in the same window shifts the rest up by one.
        if (moving.windowId === target.windowId && moving.index < index) index -= 1;
        try {
            await browser.tabs.move(moving.id, { windowId: target.windowId, index });
        } catch (err) {
            console.warn("Firefox refused to move the tab", err);
        }
    }

    async function keep(tab: Tab) {
        if (!tab.url) return;
        const bookmark = await bookmarkFor(tab.url, tab.title ?? "");
        if (!bookmark) return;
        saveItem(bookmark.id);
        kept.add(tab.url);
    }
</script>

{#if note}
    <p class="mx-1 mt-2 rounded-md bg-primary px-2 py-1 text-xs text-primary-foreground">{note}</p>
{/if}

{#each windows as w (w.id)}
    <div class="flex items-center gap-1 px-2 pt-2 pb-1">
        <p class="flex-1 text-xs font-semibold text-muted-foreground">
            {w.label} · {w.tabs.length} {w.tabs.length === 1 ? "tab" : "tabs"}
        </p>
        <button onclick={() => toggleAll(w.tabs)} class="rounded px-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">
            Select all
        </button>
    </div>
    {#each w.runs as run, ri (ri)}
    {#if run.group !== -1}
        {@const g = groups.get(run.group)}
        <!-- a tab group: its name, and the group's tabs below it -->
        <div class="mt-1 flex items-center gap-1.5 rounded px-1.5 py-0.5 text-xs">
            <span class="size-2.5 shrink-0 rounded-full" style:background-color={groupColor[g?.color ?? "grey"] ?? "#9e9e9e"}></span>
            <span class="min-w-0 flex-1 truncate font-medium">{g?.title || "Tab group"}</span>
            <button onclick={() => toggleAll(run.tabs)} class="rounded px-1 text-muted-foreground hover:bg-accent hover:text-foreground">
                Select
            </button>
            <button
                onclick={() => saveSession(run.tabs.filter(pickable), g?.title)}
                class="rounded px-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                title="Save this group as a Session you can reopen in one click"
            >
                Save as Session
            </button>
        </div>
    {/if}
    <div class:ml-2={run.group !== -1} class:border-l={run.group !== -1} class:pl-1={run.group !== -1}>
    {#each run.tabs as t (t.id)}
        {@const isKept = !!t.url && kept.has(t.url)}
        <div
            role="listitem"
            draggable="true"
            ondragstart={() => (dragTab = t)}
            ondragend={() => {
                dragTab = null;
                dropTab = null;
            }}
            ondragover={(e) => onDragOver(e, t)}
            ondragleave={() => dropTab?.id === t.id && (dropTab = null)}
            ondrop={(e) => onDrop(e, t)}
            style:box-shadow={lineFor(t.id)}
            class="group flex items-center gap-1 rounded px-1.5 py-1 hover:bg-accent"
            class:bg-accent={t.id !== undefined && selected.has(t.id)}
        >
            {#if pickable(t)}
                <input
                    type="checkbox"
                    checked={selected.has(t.id!)}
                    onchange={() => toggle(t)}
                    aria-label="Select {t.title}"
                    class="size-3.5 shrink-0 accent-primary {selected.size ? '' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'}"
                />
            {:else}
                <span class="size-3.5 shrink-0"></span>
            {/if}
            <button
                onclick={() => focus(t)}
                title={t.title}
                class="flex min-w-0 flex-1 items-center gap-2 text-left"
            >
                {#if showFavicon(t.favIconUrl)}
                    <img src={t.favIconUrl} alt="" class="size-3.5 shrink-0" />
                {:else}
                    <BookmarkIcon url={t.url} title={t.title} />
                {/if}
                <span class="min-w-0 flex-1">
                    <span
                        class="block truncate text-sm"
                        class:font-semibold={t.active && w.id === thisWindow}
                    >
                        {t.title}
                    </span>
                    <span class="block truncate text-xs text-muted-foreground">
                        {hostOf(t.url) || t.url}
                    </span>
                </span>
            </button>

            {#if canKeep(t.url)}
                <button
                    onclick={() => keep(t)}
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
            {/if}
            <button
                onclick={() => t.id !== undefined && browser.tabs.remove(t.id)}
                aria-label="Close tab"
                title="Close tab"
                class="rounded p-1 text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-background focus:opacity-100"
            >
                <XIcon class="size-3.5" />
            </button>
        </div>
    {/each}
    </div>
    {/each}
{/each}

<!-- What to do with the ticked tabs -->
{#if picked.length}
    <div class="sticky bottom-0 mt-2 space-y-1.5 rounded-lg border bg-background/95 p-2 shadow-lg backdrop-blur">
        <div class="flex items-center gap-2 text-xs">
            <span class="flex-1 font-medium">{picked.length} selected</span>
            <label class="flex items-center gap-1 text-muted-foreground">
                <input type="checkbox" bind:checked={closeAfter} class="size-3 accent-primary" />
                Close them after
            </label>
            <button onclick={() => selected.clear()} class="rounded p-0.5 hover:bg-accent" aria-label="Clear the selection">
                <XIcon class="size-3.5" />
            </button>
        </div>
        <div class="flex gap-1.5">
            <DropdownMenu.Root>
                <DropdownMenu.Trigger class="flex-1 rounded-md bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground hover:opacity-90">
                    Save to…
                </DropdownMenu.Trigger>
                <DropdownMenu.Content align="start" class="max-h-72 w-56 overflow-y-auto">
                    {#each destinations as d (d.node.id)}
                        {@const look = KIND_LOOKS[d.kind]}
                        <DropdownMenu.Item onSelect={() => sendTo(d.node)}>
                            <look.Glyph size={14} color={d.kind === "folder" ? "currentColor" : look.color} />
                            <span class="truncate">{d.node.title}</span>
                        </DropdownMenu.Item>
                    {:else}
                        <p class="px-2 py-1.5 text-xs text-muted-foreground">
                            No folders or collections in {currentSpace().name} yet.
                        </p>
                    {/each}
                </DropdownMenu.Content>
            </DropdownMenu.Root>
            <button onclick={() => saveSession()} class="flex-1 rounded-md border px-2 py-1 text-xs hover:bg-accent">
                Save as a Session
            </button>
        </div>
    </div>
{/if}
