<script lang="ts">
    // Desktop
    import Desktop from "$lib/components/desktop/Desktop.svelte";
    import { loadLooks } from "$lib/folderLooks.svelte";
    import { loadCollectionKinds } from "$lib/kinds/collections.svelte";
    import { loadTables } from "$lib/kinds/fields.svelte";
    import { loadRules } from "$lib/kinds/rules.svelte";

    // Sidebar
    import Sidebar from "$lib/components/sidebar/Sidebar.svelte";
    import PanelLeftIcon from "@lucide/svelte/icons/panel-left";
    import { bookmarks, initBookmarks } from "$lib/bookmarks/store.svelte";

    //Settings
    import SettingsDialog from "$lib/components/settings/SettingsDialog.svelte";
    import SettingsIcon from "@lucide/svelte/icons/settings";
    import PlusIcon from "@lucide/svelte/icons/plus";
    import AddDialog from "$lib/components/AddDialog.svelte";
    import { openAdd } from "$lib/addDialog.svelte";
    import {
        settings,
        initSettings,
        saveSettings,
        isDark,
    } from "$lib/settings.svelte";
    import { applyTheme, findTheme } from "$lib/themes";

    // Background
    import {
        findBackground,
        DEFAULT_LIGHT,
        DEFAULT_DARK,
    } from "$lib/backgrounds";
    import { custom, loadCustomBackground } from "$lib/customBackground.svelte";

    // Undo
    import UndoToast from "$lib/components/UndoToast.svelte";
    import { loadHistory, undo } from "$lib/bookmarks/history.svelte";

    // Icons
    import { loadIcons } from "$lib/icons.svelte";

    // Spaces
    import { loadSpaces, spaces, switchSpace } from "$lib/spaces.svelte";
    import SpaceIndicator from "$lib/components/SpaceIndicator.svelte";

    // Windows
    import { trackArea, windows, TASKBAR_H } from "$lib/windows.svelte";
    import Taskbar from "$lib/components/Taskbar.svelte";
    import Welcome from "$lib/components/Welcome.svelte";

    // States
    let settingsOpen = $state(false); // Settings dialog visibility state
    let settingsSection = $state("appearance");

    // The desktop area: maximised and snapped windows fill it
    let mainEl = $state<HTMLElement | null>(null);
    $effect(() => {
        if (mainEl) return trackArea(mainEl);
    });

    // Initialization
    loadCustomBackground();
    initSettings().then(loadHistory);
    initBookmarks();
    loadIcons();
    loadSpaces();
    loadLooks();
    loadCollectionKinds();
    loadTables();
    loadRules();
    // Apply theme based on user settings
    $effect(() => {
        const dark = isDark();
        applyTheme(
            findTheme(dark ? settings.darkTheme : settings.lightTheme, dark),
        );
    });

    // Apply desktop icon style theme (see .perch-tile in app.css)
    $effect(() => {
        document.documentElement.dataset.iconStyle = settings.iconStyle;
    });

    // Background setup
    const backgroundUrl = $derived.by(() => {
        if (settings.background?.category === "custom" && custom.url)
            return custom.url;
        const preset =
            settings.background &&
            findBackground(
                settings.background.category,
                settings.background.image,
            );
        return (preset ?? (isDark() ? DEFAULT_DARK : DEFAULT_LIGHT)).path;
    });

    // Toolbar setup
    function toggleSidebar() {
        settings.sidebarOpen = !settings.sidebarOpen;
        saveSettings();
    }

    // Listen for Ctrl+B to toggle sidebar visibility
    function onKeydown(event: KeyboardEvent) {
        if (event.ctrlKey && event.key === "b") {
            event.preventDefault();
            toggleSidebar();
        }

        // Alt+1…9 switches to that space.
        if (event.altKey && !event.ctrlKey && /^[1-9]$/.test(event.key)) {
            const space = spaces.list[Number(event.key) - 1];
            if (space) {
                event.preventDefault();
                switchSpace(space.id);
            }
        }

        const target = event.target as HTMLElement;
        const typing =
            target.isContentEditable ||
            ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
        if (event.ctrlKey && event.key === "z" && !typing) {
            event.preventDefault();
            undo();
        }

        // "?" opens the list of shortcuts.
        if (event.key === "?" && !typing && !event.ctrlKey && !event.altKey) {
            event.preventDefault();
            settingsSection = "shortcuts";
            settingsOpen = true;
        }
    }

    // The wallpaper follows the desktop area when the sidebar is docked,
    // and covers the whole window when the sidebar floats or is closed.
    const docked = $derived(settings.sidebarPinned && settings.sidebarOpen);
</script>

<svelte:window onkeydown={onKeydown} />

<div
    class="relative flex h-screen bg-cover bg-center"
    style:background-image={docked ? undefined : `url(${backgroundUrl})`}
>
    <Sidebar
        nodes={bookmarks.roots}
        open={settings.sidebarOpen}
        bind:width={settings.sidebarWidth}
        onclose={() => {
            settings.sidebarOpen = false;
            saveSettings();
        }}
    />

    <main
        bind:this={mainEl}
        class="flex min-h-0 flex-1 flex-col bg-cover bg-center p-4"
        style:background-image={docked ? `url(${backgroundUrl})` : undefined}
    >
        <div class="flex items-center justify-between">
            <button
                data-sidebar-toggle
                onclick={() => toggleSidebar()}
                class="rounded p-1 hover:bg-accent"
                aria-label="Toggle sidebar"
                title="Toggle sidebar (Ctrl+B)"
            >
                <PanelLeftIcon class="size-4" />
            </button>

            <div class="flex items-center gap-1">
                <button
                    onclick={() => openAdd()}
                    class="rounded p-1 hover:bg-accent"
                    aria-label="New collection"
                    title="New collection or widget"
                >
                    <PlusIcon class="size-4" />
                </button>
                <button
                    onclick={() => (settingsOpen = true)}
                    class="rounded p-1 hover:bg-accent"
                    aria-label="Settings"
                    title="Settings"
                >
                    <SettingsIcon class="size-4" />
                </button>
            </div>
        </div>

        <!-- with the taskbar showing, scrolling stops above it, not under it -->
        <div
            class="mt-2 min-h-0 flex-1 overflow-y-auto"
            style:padding-bottom={windows().length ? `${TASKBAR_H}px` : undefined}
        >
            <Desktop />
        </div>
    </main>

    <!-- While any window is open the taskbar shows, with the spaces at its left end -->

    {#if windows().length}

        <Taskbar />

    {:else if !settings.sidebarOpen}

        <SpaceIndicator />

    {/if}
</div>
<SettingsDialog bind:open={settingsOpen} bind:selected={settingsSection} />
<AddDialog />
<Welcome />
<UndoToast />

<style>
    main {
        font-family: system-ui, sans-serif;
    }
</style>
