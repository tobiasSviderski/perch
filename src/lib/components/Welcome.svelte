<script lang="ts">
    // First run: a short welcome that explains the three places and offers
    // to start the desktop from the Bookmarks Toolbar. Shown once, only on a
    // fresh install (people who already have spaces never see it).
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import LibraryIcon from "@lucide/svelte/icons/library";
    import BirdIcon from "@lucide/svelte/icons/bird";
    import MonitorIcon from "@lucide/svelte/icons/monitor";
    import LayersIcon from "@lucide/svelte/icons/layers";
    import { saveItem } from "$lib/spaces.svelte";
    import { placeAll } from "$lib/desktop/actions";
    import { welcome } from "$lib/welcome.svelte";

    const FLAG = "welcomed";
    const MOST = 12;

    let starters = $state<Browser.bookmarks.BookmarkTreeNode[]>([]);
    let from = $state("");

    async function check() {
        const stored = await browser.storage.local.get([FLAG, "spaces"]);
        if (stored[FLAG]) return;
        const spaces = stored.spaces as { list?: unknown[] } | undefined;
        if (spaces?.list?.length) {
            // Already using Perch from before the welcome existed.
            await browser.storage.local.set({ [FLAG]: true });
            return;
        }
        welcome.open = true;
    }
    check();

    // What "Start from my …" would put on the desktop, read each time it opens.
    $effect(() => {
        if (welcome.open) findStarters();
    });

    async function findStarters() {
        starters = [];
        // Folders first, then links, from the toolbar (or Other Bookmarks).
        const roots: { id: string; name: string }[] = [
            { id: "toolbar_____", name: "Bookmarks Toolbar" },
            { id: "unfiled_____", name: "Other Bookmarks" },
        ];
        for (const { id, name } of roots) {
            const children: Browser.bookmarks.BookmarkTreeNode[] = await browser.bookmarks.getChildren(id);
            // Firefox marks separators with a `type` the shared types don't know.
            const kids = children.filter((n) => (n as { type?: string }).type !== "separator");
            if (kids.length) {
                const folders = kids.filter((n) => !n.url);
                const links = kids.filter((n) => n.url);
                starters = [...folders, ...links].slice(0, MOST);
                from = name;
                break;
            }
        }
    }

    function done() {
        welcome.open = false;
        browser.storage.local.set({ [FLAG]: true });
    }

    function fillDesktop() {
        const ids = starters.map((n) => n.id);
        ids.forEach((id) => saveItem(id));
        placeAll(ids);
        done();
    }

    const places = [
        {
            Icon: LibraryIcon,
            name: "Library",
            text: "All your Firefox bookmarks, as Firefox keeps them. Perch shows and changes them there, and never copies them.",
        },
        {
            Icon: BirdIcon,
            name: "Nest",
            text: "What you keep in this space: folders, links and collections like an Inbox or a reading queue.",
        },
        {
            Icon: MonitorIcon,
            name: "Desktop",
            text: "Icons, widgets and windows. Drag anything here from the sidebar; open a folder to get a window.",
        },
        {
            Icon: LayersIcon,
            name: "Spaces",
            text: "Separate boards, each with its own Nest and desktop, for example Work and Home. Switch with Alt+1–9.",
        },
    ];
</script>

<Dialog.Root bind:open={welcome.open} onOpenChange={(o) => !o && done()}>
    <Dialog.Content class="sm:max-w-lg">
        <Dialog.Header>
            <Dialog.Title class="text-lg">Welcome to Perch</Dialog.Title>
            <Dialog.Description>Your bookmarks, laid out as a desktop on every new tab.</Dialog.Description>
        </Dialog.Header>

        <ul class="space-y-3 py-2">
            {#each places as p (p.name)}
                <li class="flex gap-3">
                    <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-muted">
                        <p.Icon class="size-4" />
                    </span>
                    <div class="text-sm">
                        <div class="font-medium">{p.name}</div>
                        <div class="text-muted-foreground">{p.text}</div>
                    </div>
                </li>
            {/each}
        </ul>

        <Dialog.Footer class="flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span class="text-xs text-muted-foreground">Press ? any time for shortcuts.</span>
            <div class="flex gap-2">
                <button class="rounded-md border px-3 py-1.5 text-sm hover:bg-accent" onclick={done}>
                    Start empty
                </button>
                {#if starters.length}
                    <button
                        class="rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground"
                        onclick={fillDesktop}
                        title="Puts up to {MOST} items from your {from} on the desktop"
                    >
                        Start from my {from}
                    </button>
                {/if}
            </div>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>
