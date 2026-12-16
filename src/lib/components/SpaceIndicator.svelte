<script lang="ts">
    // Bottom-left chip showing the current space while the sidebar is closed.
    // Up to 3 spaces: click a dot to switch. More: click it for the space menu.
    // Alt+1…9 switches spaces from anywhere.
    import PanelLeftIcon from "@lucide/svelte/icons/panel-left";
    import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
    import SpaceSwitcher from "./sidebar/SpaceSwitcher.svelte";
    import { settings, saveSettings } from "$lib/settings.svelte";
</script>

<div class="absolute bottom-4 left-4 z-20">
    <SpaceSwitcher
        compact
        menuClass="flex max-w-56 items-center gap-2 rounded-full border bg-background/75 py-1.5 pr-3 pl-2.5 text-sm font-medium shadow-sm backdrop-blur hover:bg-background/90"
    >
        {#snippet extra()}
            <DropdownMenu.Item
                onSelect={() => {
                    settings.sidebarOpen = true;
                    saveSettings();
                }}
            >
                <PanelLeftIcon class="size-3.5" /> Open sidebar
                <DropdownMenu.Shortcut>Ctrl+B</DropdownMenu.Shortcut>
            </DropdownMenu.Item>
            <DropdownMenu.Separator />
        {/snippet}
    </SpaceSwitcher>
</div>
