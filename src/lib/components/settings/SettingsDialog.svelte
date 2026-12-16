<script lang="ts">
    import * as Dialog from "$lib/components/ui/dialog/index.js";

    import AppearanceSettings from "./AppearanceSettings.svelte";
    import BookmarksSettings from "./BookmarksSettings.svelte";
    import IconsSettings from "./IconsSettings.svelte";
    import DesktopSettings from "./DesktopSettings.svelte";
    import DataSettings from "./DataSettings.svelte";
    import ShortcutsSettings from "./ShortcutsSettings.svelte";
    import AboutSettings from "./AboutSettings.svelte";

    const categories = [
        { id: "appearance", label: "Appearance", component: AppearanceSettings },
        { id: "desktop", label: "Desktop", component: DesktopSettings },
        { id: "bookmarks", label: "Bookmarks", component: BookmarksSettings },
        { id: "icons", label: "Icons", component: IconsSettings },
        { id: "data", label: "Data", component: DataSettings },
        { id: "shortcuts", label: "Shortcuts", component: ShortcutsSettings },
        { id: "about", label: "About", component: AboutSettings },
    ];

    // `selected` can be set from outside, e.g. "?" opens straight at Shortcuts.
    let {
        open = $bindable(false),
        selected = $bindable("appearance"),
    }: { open?: boolean; selected?: string } = $props();
    const current = $derived(categories.find((item) => item.id === selected));
</script>

<Dialog.Root bind:open>
    <Dialog.Content class="flex h-[28rem] gap-0 p-0 overflow-hidden sm:max-w-3xl">
        <div class="flex w-full">
            <nav class="w-48 shrink-0 border-r p-2">
                <Dialog.Title class="px-2 py-2 text-sm font-semibold">
                    Settings
                </Dialog.Title>
                {#each categories as item (item.id)}
                    <button
                        onclick={() => (selected = item.id)}
                        class="block w-full rounded px-2 py-1 text-left text-sm hover:bg-accent"
                        class:bg-accent={selected === item.id}
                    >
                        {item.label}
                    </button>
                {/each}
            </nav>

            <section class="flex-1 overflow-y-auto p-4">
                {#if current}
                    <current.component />
                {/if}
            </section>
        </div>
    </Dialog.Content>
</Dialog.Root>