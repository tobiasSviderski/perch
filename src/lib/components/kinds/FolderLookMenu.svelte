<script lang="ts">
    // "Look >" submenu for a folder: contents or plain, colour, icon.
    import * as ContextMenu from "$lib/components/ui/context-menu/index.js"
    import { lookOf, setLook, FOLDER_COLORS, type FolderStyle} from "$lib/folderLooks.svelte"
    import { FOLDER_ICONS } from "$lib/kinds/folderIcons";

    let { id }: { id: string } = $props();
    const look = $derived(lookOf(id));
</script>

<ContextMenu.Sub>
    <ContextMenu.SubTrigger>Look</ContextMenu.SubTrigger>
    <ContextMenu.SubContent class="w-64">
        <ContextMenu.RadioGroup
            value={look.style}
            onValueChange={(v) => setLook(id, { style: v as FolderStyle})}
        >
            <ContextMenu.RadioItem value="contents">Show contents</ContextMenu.RadioItem>
            <ContextMenu.RadioItem value="plain">Plain folder</ContextMenu.RadioItem>
        </ContextMenu.RadioGroup>

        <ContextMenu.Separator />
        <ContextMenu.Label class="text-xs text-muted-foreground">Colour</ContextMenu.Label>
        <div class="flex flex-wrap gap-1.5 px-2 pb-2">
            <button
                aria-label="No colour"
                onclick={() => setLook(id, { color: null })}
                class="size-5 rounded-full border-2 bg-background"
                class:border-foreground={look.color === null}
            ></button>
            {#each FOLDER_COLORS as color (color)}
                <button
                    aria-label="Use colour {color}"
                    onclick={() => setLook(id, { color })}
                    class="size-5 rounded-full border-2"
                    class:border-foreground={look.color === color}
                    class:border-transparent={look.color !== color}
                    style:background={color}
                ></button>
            {/each}
        </div>

        <ContextMenu.Label class="text-xs text-muted-foreground">Icon</ContextMenu.Label>
        <div class="grid grid-cols-6 gap-1 px-1 pb-1">
            {#each Object.entries(FOLDER_ICONS) as [name, Icon] (name)}
                <button
                    aria-label={name}
                    title={name}
                    onclick={() => setLook(id, { icon: name, style: "plain"})}
                    class="grid size-8 place-items-center rounded hover:bg-accent"
                    class:bg-accent={look.style === "plain" && look.icon === name}
                >
                    <Icon class="size-4" />
                </button>
            {/each}
        </div>
    </ContextMenu.SubContent>
</ContextMenu.Sub>