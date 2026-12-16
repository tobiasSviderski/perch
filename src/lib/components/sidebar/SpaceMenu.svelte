<script lang="ts">
    // The space menu: switch, add, rename, recolour and delete spaces.
    // Used in the sidebar footer and in the corner indicator when the sidebar is closed.
    import type { Snippet } from "svelte";
    import ChevronDownIcon from "@lucide/svelte/icons/chevron-down";
    import PlusIcon from "@lucide/svelte/icons/plus";
    import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
    import EditBookmarkDialog from "./EditBookmarkDialog.svelte";
    import {
        spaces,
        currentSpace,
        switchSpace,
        addSpace,
        renameSpace,
        recolorSpace,
        deleteSpace,
        SPACE_COLORS,
    } from "$lib/spaces.svelte";

    let {
        triggerClass = "flex w-full items-center gap-2 rounded px-2 py-1 text-left text-sm font-semibold hover:bg-accent",
        extra,
    }: { triggerClass?: string; extra?: Snippet } = $props();

    let nameOpen = $state(false);
    let nameDialog = $state({
        heading: "",
        title: "",
        save: (_title: string) => {},
    });

    function askName(
        heading: string,
        title: string,
        save: (title: string) => void,
    ) {
        nameDialog = { heading, title, save };
        nameOpen = true;
    }
</script>

    <DropdownMenu.Root>
        <DropdownMenu.Trigger class={triggerClass} title="Spaces">
            <span
                class="size-2.5 shrink-0 rounded-full"
                style:background={currentSpace().color}
            ></span>
            <span class="flex-1 truncate">{currentSpace().name}</span>
            <ChevronDownIcon class="size-3.5 text-muted-foreground" />
        </DropdownMenu.Trigger>

        <DropdownMenu.Content class="w-56" side="top" align="start">
            {#if extra}{@render extra()}{/if}
            <DropdownMenu.Label>Spaces</DropdownMenu.Label>
            <DropdownMenu.RadioGroup
                value={spaces.currentId}
                onValueChange={switchSpace}
            >
                {#each spaces.list as space, i (space.id)}
                    <DropdownMenu.RadioItem value={space.id}>
                        <span
                            class="mr-2 size-2.5 rounded-full"
                            style:background={space.color}
                        ></span>
                        {space.name}
                    {#if i < 9}<DropdownMenu.Shortcut>Alt+{i + 1}</DropdownMenu.Shortcut>{/if}
                    </DropdownMenu.RadioItem>
                {/each}
            </DropdownMenu.RadioGroup>

            <DropdownMenu.Separator />
            <DropdownMenu.Item
                onSelect={() =>
                    askName("New space", "New space", (name) =>
                        addSpace(name || "New space"),
                    )}
            >
                <PlusIcon class="size-3.5" /> New space
            </DropdownMenu.Item>
            <DropdownMenu.Item
                onSelect={() =>
                    askName(
                        "Rename space",
                        currentSpace().name,
                        (name) => renameSpace(currentSpace().id, name),
                    )}
            >
                Rename "{currentSpace().name}"…
            </DropdownMenu.Item>

            <DropdownMenu.Sub>
                <DropdownMenu.SubTrigger>
                    Colour
                </DropdownMenu.SubTrigger>
                <DropdownMenu.SubContent class="flex gap-1.5 p-2">
                    {#each SPACE_COLORS as color (color)}
                        <button
                            aria-label="Use colour {color}"
                            onclick={() =>
                                recolorSpace(currentSpace().id, color)}
                            class="size-5 rounded-full border-2"
                            class:border-foreground={currentSpace()
                                .color === color}
                            class:border-transparent={currentSpace()
                                .color !== color}
                            style:background={color}
                        ></button>
                    {/each}
                </DropdownMenu.SubContent>
            </DropdownMenu.Sub>

            <DropdownMenu.Item
                class="text-destructive"
                disabled={spaces.list.length <= 1}
                onSelect={() => {
                    if (
                        confirm(
                            `Delete the space "${currentSpace().name}"? Your bookmarks are not affected.`,
                        )
                    ) {
                        deleteSpace(currentSpace().id);
                    }
                }}
            >
                Delete "{currentSpace().name}"
            </DropdownMenu.Item>
        </DropdownMenu.Content>
    </DropdownMenu.Root>

<EditBookmarkDialog
    bind:open={nameOpen}
    heading={nameDialog.heading}
    title={nameDialog.title}
    url={null}
    onsave={nameDialog.save}
/>

