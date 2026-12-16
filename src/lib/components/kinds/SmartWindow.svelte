<script lang="ts">
    // Window form of a Smart folder: its rule as editable conditions, and every
    // bookmark that matches, newest first. Read-only: the bookmarks stay where
    // they are, so nothing can be dropped in.
    import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
    import PlusIcon from "@lucide/svelte/icons/plus";
    import XIcon from "@lucide/svelte/icons/x";
    import WindowFrame from "$lib/components/desktop/WindowFrame.svelte";
    import BookmarkIcon from "$lib/components/sidebar/BookmarkIcon.svelte";
    import { bookmarks } from "$lib/bookmarks/store.svelte";
    import { indexTree } from "$lib/bookmarks/view";
    import { findWindow } from "$lib/windows.svelte";
    import { KIND_LOOKS } from "$lib/kinds/badges";
    import {
        ruleOf,
        runRule,
        setMatch,
        addCondition,
        setCondition,
        removeCondition,
        CONDITIONS,
        ADDED_WITHIN,
        type ConditionType,
    } from "$lib/kinds/rules.svelte";
    import { openLink } from "$lib/open";
    import type { WindowProps } from "$lib/kinds/types";

    type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;

    let { winId }: WindowProps = $props();

    const look = KIND_LOOKS.smart;
    const ws = $derived(findWindow(winId));
    const index = $derived(indexTree(bookmarks.roots));
    const node = $derived(index.get(ws?.target ?? ""));
    const rule = $derived(node ? ruleOf(node.id) : null);
    const results = $derived(node && rule ? runRule(rule, bookmarks.roots, node.id) : []);

    // Every folder, with its path, for "Inside folder".
    const folders = $derived.by(() => {
        const list: { id: string; path: string }[] = [];
        const walk = (nodes: BookmarkNode[], path: string[]) => {
            for (const n of nodes) {
                if (!n.children || n.id === node?.id) continue;
                const here = [...path, n.title || "Untitled"];
                if (n.parentId !== "root________" || n.children.length) list.push({ id: n.id, path: here.join(" › ") });
                walk(n.children, here);
            }
        };
        walk(bookmarks.roots, []);
        return list;
    });

    function hostOf(url: string | undefined) {
        try {
            return new URL(url ?? "").hostname.replace(/^www\./, "");
        } catch {
            return "";
        }
    }

    const chip = "flex items-center gap-1.5 rounded-lg border border-dashed px-2 py-1 text-sm";
    const field = "min-w-0 rounded bg-transparent px-1 text-sm focus:outline-none";
</script>

{#if node && rule}
    <WindowFrame {winId} label={node.title}>
        {#snippet title()}
            <look.Glyph size={18} color={look.color} class="shrink-0" />
            <span class="truncate">{node.title}</span>
        {/snippet}
        {#snippet extra()}
            <span class="text-sm" style:color={look.color}>{results.length} match{results.length === 1 ? "" : "es"}</span>
        {/snippet}

        <!-- The rule -->
        <div class="flex flex-wrap items-center gap-2 text-sm">
            <span class="text-muted-foreground">Show bookmarks matching</span>
            <select
                value={rule.match}
                onchange={(e) => setMatch(node.id, e.currentTarget.value as "all" | "any")}
                class="rounded border bg-background px-1 py-0.5"
            >
                <option value="all">all of</option>
                <option value="any">any of</option>
            </select>

            {#each rule.conditions as c (c.id)}
                <span class={chip} style:border-color="color-mix(in oklab, {look.color} 60%, transparent)">
                    <span style:color={look.color}>{CONDITIONS[c.type].label}</span>
                    {#if c.type === "site"}
                        <input
                            value={c.value}
                            placeholder="arxiv.org"
                            oninput={(e) => setCondition(node.id, c.id, e.currentTarget.value)}
                            class="{field} w-32"
                        />
                    {:else if c.type === "title"}
                        <input
                            value={c.value}
                            placeholder="words"
                            oninput={(e) => setCondition(node.id, c.id, e.currentTarget.value)}
                            class="{field} w-32"
                        />
                    {:else if c.type === "added"}
                        <select
                            value={c.value}
                            onchange={(e) => setCondition(node.id, c.id, e.currentTarget.value)}
                            class="{field} bg-background"
                        >
                            {#each ADDED_WITHIN as a (a.days)}
                                <option value={a.days}>{a.label}</option>
                            {/each}
                        </select>
                    {:else}
                        <select
                            value={c.value}
                            onchange={(e) => setCondition(node.id, c.id, e.currentTarget.value)}
                            class="{field} max-w-56 bg-background"
                        >
                            <option value="">choose…</option>
                            {#each folders as f (f.id)}
                                <option value={f.id}>{f.path}</option>
                            {/each}
                        </select>
                    {/if}
                    <button
                        onclick={() => removeCondition(node.id, c.id)}
                        aria-label="Remove condition"
                        class="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                        <XIcon class="size-3.5" />
                    </button>
                </span>
            {/each}

            <DropdownMenu.Root>
                <DropdownMenu.Trigger class="flex items-center gap-1 rounded-lg px-2 py-1 text-muted-foreground hover:bg-accent hover:text-foreground">
                    <PlusIcon class="size-3.5" /> Add condition
                </DropdownMenu.Trigger>
                <DropdownMenu.Content class="w-52">
                    {#each Object.entries(CONDITIONS) as [type, c] (type)}
                        <DropdownMenu.Item onSelect={() => addCondition(node.id, type as ConditionType)}>{c.label}</DropdownMenu.Item>
                    {/each}
                </DropdownMenu.Content>
            </DropdownMenu.Root>
        </div>

        <!-- What matches -->
        <div aria-label="Matching bookmarks" class="min-h-0 flex-1 overflow-auto rounded-lg border">
            {#each results as r (r.id)}
                {@const parent = index.get(r.parentId ?? "")}
                <a
                    href={r.url}
                    onclick={(e) => openLink(r.url!, e)}
                    title={r.url}
                    class="flex items-center gap-2.5 border-b border-border/50 px-3 py-2 text-sm hover:bg-accent"
                >
                    <BookmarkIcon url={r.url} title={r.title} size={16} />
                    <span class="min-w-0 flex-1 truncate">{r.title}</span>
                    <span class="hidden shrink-0 text-xs text-muted-foreground sm:inline">{hostOf(r.url)}</span>
                    {#if parent}
                        <span class="max-w-40 shrink-0 truncate text-xs text-muted-foreground">in {parent.title}</span>
                    {/if}
                </a>
            {:else}
                <p class="px-3 py-6 text-center text-sm text-muted-foreground">
                    {rule.conditions.some((c) => c.value.trim())
                        ? "Nothing matches yet."
                        : "Add a condition to gather bookmarks, for example Site: arxiv.org."}
                </p>
            {/each}
        </div>

        <p class="text-xs text-muted-foreground">
            Read-only: these bookmarks stay where they are. Change the rule to change what shows.
        </p>
    </WindowFrame>
{/if}
