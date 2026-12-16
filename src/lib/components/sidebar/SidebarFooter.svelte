<script lang="ts">
    import {
        settings,
        saveSettings,
        type SidebarMode,
    } from "$lib/settings.svelte";
    import SpaceSwitcher from "./SpaceSwitcher.svelte";

    import PinIcon from "@lucide/svelte/icons/pin";
    import PinOffIcon from "@lucide/svelte/icons/pin-off";

    const modes: { id: SidebarMode; label: string }[] = [
        { id: "library", label: "Library" },
        { id: "nest", label: "Nest" },
    ];

    function setMode(mode: SidebarMode) {
        settings.sidebarMode = mode;
        saveSettings();
    }
</script>

<div class="flex flex-col gap-2 border-t p-2">
    <div class="flex items-center gap-1">
        <div class="min-w-0 flex-1">
            <SpaceSwitcher />
        </div>
        <button
            onclick={() => {
                settings.sidebarPinned = !settings.sidebarPinned;
                saveSettings();
            }}
            class="rounded p-1 text-muted-foreground hover:bg-accent"
            aria-pressed={settings.sidebarPinned}
            aria-label={settings.sidebarPinned
                ? "Unpin sidebar"
                : "Pin sidebar"}
            title={settings.sidebarPinned
                ? "Unpin sidebar (float over the desktop)"
                : "Pin sidebar"}
        >
            {#if settings.sidebarPinned}
                <PinIcon class="size-4" />
            {:else}
                <PinOffIcon class="size-4" />
            {/if}
        </button>
    </div>
    <div
        role="group"
        aria-label="Sidebar mode"
        class="grid grid-cols-2 gap-1 rounded-md border p-0.5"
    >
        {#each modes as m (m.id)}
            <button
                onclick={() => setMode(m.id)}
                aria-pressed={settings.sidebarMode === m.id}
                class={settings.sidebarMode === m.id
                    ? "rounded bg-primary px-2 py-1 text-sm text-primary-foreground"
                    : "rounded px-2 py-1 text-sm hover:bg-accent"}
            >
                {m.label}
            </button>
        {/each}
    </div>
</div>
