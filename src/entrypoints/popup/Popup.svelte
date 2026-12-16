<script lang="ts">
    // The toolbar popup: a quick save. The current page goes into a folder or
    // collection of a space in one click; selected tabs or a tab group can go
    // in all at once, or become a Session. Anything bigger happens in Perch.
    import CheckIcon from "@lucide/svelte/icons/check";
    import ExternalLinkIcon from "@lucide/svelte/icons/external-link";
    import BookmarkCheckIcon from "@lucide/svelte/icons/bookmark-check";
    import { KIND_LOOKS } from "$lib/kinds/badges";
    import type { CollectionKind } from "$lib/kinds/collections.svelte";
    import { initSettings, settings, isDark } from "$lib/settings.svelte";
    import { applyTheme, findTheme } from "$lib/themes";
    import {
        canSave,
        loadChoices,
        lastChoice,
        rememberChoice,
        alreadySavedIn,
        saveTabs,
        saveAsSession,
        openPerch,
        type SpaceChoice,
    } from "$lib/quicksave";

    type Tab = Browser.tabs.Tab & { groupId?: number };

    let ready = $state(false);
    let page = $state<Tab | null>(null);
    let title = $state("");
    let savedIn = $state<string[]>([]);

    let spaces = $state<SpaceChoice[]>([]);
    let spaceId = $state("");
    let target = $state("");
    const space = $derived(spaces.find((s) => s.id === spaceId));
    const dest = $derived(space?.destinations.find((d) => d.id === target));

    // Several tabs: the selected ones, or else the tab group of this page.
    let many = $state<Tab[]>([]);
    let manyFrom = $state<"selected" | "group" | null>(null);
    let groupName = $state("");

    let done = $state("");

    async function start() {
        await initSettings();
        applyTheme(findTheme(isDark() ? settings.darkTheme : settings.lightTheme, isDark()));

        const [active] = (await browser.tabs.query({ active: true, currentWindow: true })) as Tab[];
        page = active ?? null;
        title = active?.title ?? "";
        if (canSave(active?.url)) savedIn = await alreadySavedIn(active!.url!);

        const selected = ((await browser.tabs.query({ highlighted: true, currentWindow: true })) as Tab[]).filter(
            (t) => canSave(t.url),
        );
        if (selected.length > 1) {
            many = selected;
            manyFrom = "selected";
        } else if (active?.groupId !== undefined && active.groupId !== -1) {
            const all = (await browser.tabs.query({ currentWindow: true })) as Tab[];
            const group = all.filter((t) => t.groupId === active.groupId && canSave(t.url));
            if (group.length > 1) {
                many = group;
                manyFrom = "group";
                try {
                    // Only where the browser lets Perch read group names.
                    const api = (browser as unknown as { tabGroups?: { get(id: number): Promise<{ title?: string }> } }).tabGroups;
                    groupName = (await api?.get(active.groupId))?.title ?? "";
                } catch {
                    groupName = "";
                }
            }
        }

        const choices = await loadChoices();
        spaces = choices.spaces;
        const last = await lastChoice();
        spaceId = spaces.some((s) => s.id === last.space) ? last.space! : choices.currentId;
        pickTarget(last.target);
        ready = true;
    }
    start();

    // Keeps the last place if this space has it, else its first collection.
    function pickTarget(wanted?: string) {
        const list = spaces.find((s) => s.id === spaceId)?.destinations ?? [];
        target = list.some((d) => d.id === wanted) ? wanted! : (list[0]?.id ?? "");
    }

    function finish(message: string) {
        done = message;
        rememberChoice(spaceId, target);
        setTimeout(() => window.close(), 900);
    }

    async function savePage() {
        if (!page || !dest) return;
        await saveTabs([{ title: title.trim() || page.title, url: page.url }], dest.id);
        finish(`Saved to ${dest.title}`);
    }

    async function saveMany() {
        if (!dest) return;
        const n = await saveTabs(many, dest.id);
        finish(`Saved ${n} tabs to ${dest.title}`);
    }

    async function saveSession() {
        const date = new Date().toLocaleDateString(undefined, { day: "numeric", month: "short" });
        const name = groupName || `Tabs, ${date}`;
        const n = await saveAsSession(many, name, spaceId);
        finish(`Saved ${n} tabs as the Session “${name}”`);
    }

    const looks = (kind: string) => KIND_LOOKS[kind as CollectionKind] ?? KIND_LOOKS.folder;
    const host = (url?: string) => {
        try {
            return new URL(url!).host;
        } catch {
            return "";
        }
    };
    const primary =
        "w-full rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50";
    const secondary = "flex-1 rounded-md border px-2 py-1.5 text-sm hover:bg-accent disabled:opacity-50";
</script>

<div class="flex w-[340px] flex-col gap-3 bg-background p-3 text-foreground">
    {#if done}
        <div class="flex flex-col items-center gap-2 py-8 text-center">
            <span class="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground">
                <CheckIcon class="size-5" />
            </span>
            <p class="text-sm font-medium">{done}</p>
        </div>
    {:else if ready}
        <!-- This page -->
        {#if page && canSave(page.url)}
            <div class="flex items-start gap-2.5">
                {#if page.favIconUrl}
                    <img src={page.favIconUrl} alt="" class="mt-1.5 size-4 shrink-0" />
                {/if}
                <div class="min-w-0 flex-1">
                    <input
                        bind:value={title}
                        aria-label="Title"
                        class="w-full rounded border-transparent bg-transparent px-1 py-0.5 text-sm font-medium hover:border-input focus:border-input focus:outline-none border"
                    />
                    <div class="truncate px-1 text-xs text-muted-foreground">{host(page.url)}</div>
                </div>
            </div>
            {#if savedIn.length}
                <div class="flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
                    <BookmarkCheckIcon class="size-3.5 shrink-0" />
                    <span class="truncate">Already saved in {savedIn.join(", ")}</span>
                </div>
            {/if}
        {:else}
            <p class="text-sm text-muted-foreground">This page can't be saved as a bookmark.</p>
        {/if}

        <!-- Where to -->
        {#if spaces.length > 1}
            <div class="flex flex-wrap gap-1" role="radiogroup" aria-label="Space">
                {#each spaces as s (s.id)}
                    <button
                        role="radio"
                        aria-checked={s.id === spaceId}
                        onclick={() => {
                            spaceId = s.id;
                            pickTarget(target);
                        }}
                        class="flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs hover:bg-accent"
                        class:bg-accent={s.id === spaceId}
                        class:font-medium={s.id === spaceId}
                    >
                        <span class="size-2 rounded-full" style:background-color={s.color}></span>
                        {s.name}
                    </button>
                {/each}
            </div>
        {/if}

        {#if space?.destinations.length}
            <div class="max-h-52 space-y-0.5 overflow-y-auto" role="radiogroup" aria-label="Save to">
                {#each space.destinations as d (d.id)}
                    {@const look = looks(d.kind)}
                    <button
                        role="radio"
                        aria-checked={d.id === target}
                        onclick={() => (target = d.id)}
                        ondblclick={() => page && canSave(page.url) && savePage()}
                        class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                        class:bg-accent={d.id === target}
                    >
                        <look.Glyph size={15} color={d.kind === "folder" ? "currentColor" : look.color} />
                        <span class="min-w-0 flex-1 truncate">{d.title}</span>
                        {#if d.kind !== "folder"}
                            <span class="text-xs text-muted-foreground">{look.label}</span>
                        {/if}
                        {#if d.id === target}<CheckIcon class="size-3.5 text-primary" />{/if}
                    </button>
                {/each}
            </div>
        {:else}
            <p class="text-sm text-muted-foreground">
                {space?.name ?? "This space"} has no folders or collections yet. Add one in Perch first.
            </p>
        {/if}

        {#if page && canSave(page.url)}
            <button class={primary} disabled={!dest} onclick={savePage}>
                Save{dest ? ` to ${dest.title}` : ""}
            </button>
        {/if}

        <!-- Several tabs -->
        {#if manyFrom}
            <div class="space-y-1.5 border-t pt-3">
                <div class="text-xs text-muted-foreground">
                    {many.length}
                    {manyFrom === "selected" ? "selected tabs" : `tabs in ${groupName ? `the group “${groupName}”` : "this tab group"}`}
                </div>
                <div class="flex gap-2">
                    <button class={secondary} disabled={!dest} onclick={saveMany}>
                        Save all{dest ? ` to ${dest.title}` : ""}
                    </button>
                    <button class={secondary} onclick={saveSession} title="A new Session collection you can reopen in one click">
                        Save as a Session
                    </button>
                </div>
            </div>
        {/if}

        <button
            onclick={openPerch}
            class="flex items-center justify-center gap-1.5 border-t pt-2.5 text-xs text-muted-foreground hover:text-foreground"
        >
            Open Perch <ExternalLinkIcon class="size-3" />
        </button>
    {/if}
</div>
