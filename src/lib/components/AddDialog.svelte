<script lang="ts">
    import { untrack } from "svelte";
    // "New in <space>": pick a kind of collection (or, later, a widget), name it,
    // and it is created in Other Bookmarks, saved in this space and, if wanted,
    // put on the desktop.
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import { addDialog } from "$lib/addDialog.svelte";
    import { KIND_LOOKS } from "$lib/kinds/badges";
    import { collectionKinds, setKind, type CollectionKind } from "$lib/kinds/collections.svelte";
    import { createFolder } from "$lib/bookmarks/api";
    import { bookmarks } from "$lib/bookmarks/store.svelte";
    import { indexTree } from "$lib/bookmarks/view";
    import { currentSpace, saveItem } from "$lib/spaces.svelte";
    import { placeAll } from "$lib/desktop/actions";
    import { launch } from "$lib/windows.svelte";
    import { addWidgetToDesktop } from "$lib/desktop/actions";
    import { WIDGET_LIST } from "$lib/widgets/registry";
    import ClockIcon from "@lucide/svelte/icons/clock";
    import NotesIcon from "@lucide/svelte/icons/notebook-pen";
    import TimerIcon from "@lucide/svelte/icons/timer";
    import GlobeIcon from "@lucide/svelte/icons/globe";
    import CalendarIcon from "@lucide/svelte/icons/calendar-days";

    const ORDER: CollectionKind[] = ["folder", "database", "queue", "revisit", "smart", "session", "inbox", "archive"];

    // What each kind does, in two short lines.
    const DETAILS: Record<CollectionKind, string[]> = {
        folder: ["A normal Firefox bookmark folder.", "Opens as a window of icons."],
        database: ["Every row is a bookmark you can click.", "Starts with Status and Notes; add your own columns."],
        queue: ["Tick items off, or open them to mark them done.", "Done items fold away; progress shows on the icon."],
        revisit: ["Choose how often: every day, week or month.", "Due pages come first and show a dot."],
        smart: ["Gathers bookmarks by site, words, date or folder.", "Read-only: the bookmarks stay where they are."],
        session: ["Opens all its pages with one click.", "Or all of them in a new window."],
        inbox: ["Bookmarks saved to Other Bookmarks land here.", "The count shows how many wait to be sorted."],
        archive: ["Kept, but faded and folded away in the Nest.", "Turn it back into a folder any time."],
    };

    const WIDGET_ICONS = { clock: ClockIcon, notes: NotesIcon, timer: TimerIcon, worldclocks: GlobeIcon, calendar: CalendarIcon };
    let pickedWidget = $state(WIDGET_LIST[0]!.id);

    function addPickedWidget() {
        const def = WIDGET_LIST.find((w) => w.id === pickedWidget);
        if (!def) return;
        addWidgetToDesktop(def.id, def.label, def.sizes[0]!.w, def.sizes[0]!.h);
        addDialog.open = false;
    }

    const space = $derived(currentSpace());
    const look = $derived(KIND_LOOKS[addDialog.kind]);

    let name = $state("");
    let onDesktop = $state(true);
    let busy = $state(false);

    // Picking another kind suggests its name, unless one was typed.
    let typed = $state(false);
    $effect(() => {
        if (!typed) name = look.label;
    });
    // Each time the dialog opens, start fresh (only `open` is watched here).
    $effect(() => {
        if (addDialog.open) {
            untrack(() => {
                typed = false;
                name = KIND_LOOKS[addDialog.kind].label;
            });
        }
    });

    // There is one inbox: say which folder stops being it.
    const index = $derived(indexTree(bookmarks.roots));
    const currentInbox = $derived(
        Object.entries(collectionKinds).find(([, k]) => k === "inbox")?.[0],
    );

    async function create() {
        if (busy) return;
        busy = true;
        try {
            const kind = addDialog.kind;
            const folder = await createFolder("unfiled_____", name.trim() || look.label);
            if (kind !== "folder") setKind(folder.id, kind);
            saveItem(folder.id);
            if (onDesktop) placeAll([folder.id], 0);
            addDialog.open = false;
            // A smart folder is empty until it has a rule: open it straight away.
            if (kind === "smart") launch(folder.id);
        } catch (err) {
            console.warn("Firefox refused to create the folder", err);
        } finally {
            busy = false;
        }
    }
</script>

<Dialog.Root bind:open={addDialog.open}>
    <Dialog.Content class="flex max-h-[85vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <div class="flex items-center gap-3 border-b px-5 py-4 pr-12">
            <Dialog.Title class="flex-1 text-lg">
                New in <span style:color={space.color}>{space.name}</span>
            </Dialog.Title>
            <div role="tablist" class="flex gap-0.5 rounded-lg bg-muted p-0.5 text-sm">
                {#each [["collection", "Collection"], ["widget", "Widget"]] as [id, text] (id)}
                    <button
                        role="tab"
                        aria-selected={addDialog.tab === id}
                        onclick={() => (addDialog.tab = id as "collection" | "widget")}
                        class={addDialog.tab === id
                            ? "rounded-md bg-background px-3 py-1 font-medium shadow-sm"
                            : "rounded-md px-3 py-1 text-muted-foreground hover:text-foreground"}
                    >
                        {text}
                    </button>
                {/each}
            </div>
        </div>

        {#if addDialog.tab === "collection"}
            <div class="flex min-h-0 flex-1">
                <!-- The kinds -->
                <div class="grid min-h-0 flex-1 grid-cols-2 content-start gap-2 overflow-y-auto p-4">
                    {#each ORDER as kind (kind)}
                        {@const k = KIND_LOOKS[kind]}
                        {@const picked = addDialog.kind === kind}
                        <button
                            onclick={() => (addDialog.kind = kind)}
                            aria-pressed={picked}
                            class="flex items-start gap-3 rounded-xl border p-3 text-left transition-colors hover:bg-accent"
                            style:border-color={picked ? k.color : undefined}
                            style:background={picked ? `color-mix(in oklab, ${k.color} 10%, transparent)` : undefined}
                        >
                            <span
                                class="grid size-9 shrink-0 place-items-center rounded-lg"
                                style:background="color-mix(in oklab, {k.color} 18%, transparent)"
                            >
                                <k.Glyph size={18} color={k.color} />
                            </span>
                            <span class="flex min-w-0 flex-col gap-0.5">
                                <span class="text-sm font-semibold">{k.label}</span>
                                <span class="text-xs leading-snug text-muted-foreground">{k.about}</span>
                            </span>
                        </button>
                    {/each}
                </div>

                <!-- The picked kind -->
                <form
                    class="flex w-72 shrink-0 flex-col gap-4 border-l bg-muted/30 p-4"
                    onsubmit={(e) => {
                        e.preventDefault();
                        create();
                    }}
                >
                    <div class="flex items-center gap-2 font-semibold">
                        <look.Glyph size={18} color={look.color} />
                        {look.label}
                    </div>
                    <ul class="flex flex-col gap-1.5 text-sm text-muted-foreground">
                        {#each DETAILS[addDialog.kind] as line (line)}
                            <li class="flex gap-2">
                                <span class="mt-1.5 size-1.5 shrink-0 rounded-full" style:background={look.color}></span>
                                {line}
                            </li>
                        {/each}
                    </ul>

                    <label class="flex flex-col gap-1.5 text-xs text-muted-foreground">
                        Name
                        <input
                            bind:value={name}
                            oninput={() => (typed = true)}
                            class="rounded-md border bg-background px-2.5 py-1.5 text-sm text-foreground"
                        />
                    </label>

                    <label class="flex items-center gap-2 text-sm">
                        <input type="checkbox" bind:checked={onDesktop} class="size-4 accent-primary" />
                        Also put it on the desktop
                    </label>

                    {#if addDialog.kind === "inbox" && currentInbox}
                        <p class="text-xs text-muted-foreground">
                            "{index.get(currentInbox)?.title ?? "Your inbox"}" is the inbox now. It becomes a plain folder.
                        </p>
                    {/if}

                    <p class="mt-auto text-xs text-muted-foreground">It's a new folder in Other Bookmarks.</p>
                    <div class="flex justify-end gap-2">
                        <button
                            type="button"
                            onclick={() => (addDialog.open = false)}
                            class="rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={busy}
                            class="rounded-md px-3 py-1.5 text-sm font-semibold disabled:opacity-60"
                            style:background={look.color}
                            style:color={look.ink}
                        >
                            Create {look.label.toLowerCase()}
                        </button>
                    </div>
                </form>
            </div>
        {:else}
            <div class="flex flex-col gap-4 p-5">
                <p class="text-sm text-muted-foreground">Widgets sit on the desktop next to your icons. Drag them by the grip at their top.</p>
                <div class="grid grid-cols-3 gap-2">
                    {#each WIDGET_LIST as w (w.id)}
                        {@const Icon = WIDGET_ICONS[w.id as keyof typeof WIDGET_ICONS]}
                        <button
                            onclick={() => (pickedWidget = w.id)}
                            ondblclick={() => {
                                pickedWidget = w.id;
                                addPickedWidget();
                            }}
                            aria-pressed={pickedWidget === w.id}
                            class="flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left hover:bg-accent"
                            class:border-primary={pickedWidget === w.id}
                            class:bg-accent={pickedWidget === w.id}
                        >
                            {#if Icon}<Icon class="size-5 text-primary" />{/if}
                            <span class="text-sm font-semibold">{w.label}</span>
                            <span class="text-xs text-muted-foreground">{w.about}</span>
                            <span class="text-xs text-muted-foreground">{w.sizes.map((x) => `${x.w}×${x.h}`).join(" · ")}</span>
                        </button>
                    {/each}
                </div>
                <div class="flex justify-end gap-2">
                    <button onclick={() => (addDialog.open = false)} class="rounded-md border px-3 py-1.5 text-sm hover:bg-accent">
                        Cancel
                    </button>
                    <button onclick={addPickedWidget} class="rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground">
                        Add to the desktop
                    </button>
                </div>
            </div>
        {/if}
    </Dialog.Content>
</Dialog.Root>
