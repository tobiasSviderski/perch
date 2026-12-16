<script lang="ts">
    import * as Dialog from "$lib/components/ui/dialog/index.js";

    type Props = {
        open: boolean;
        heading: string;
        title: string;
        url?: string | null;
        onsave: (title: string, url?: string) => void;
    }

    let { open = $bindable(false), heading, title, url, onsave }: Props = $props();

    let titleValue = $state('');
    let urlValue = $state('');

    $effect(() => {
        if (open) {
            titleValue = title;
            urlValue = url ?? '';
        }
    });

    function submit(e: SubmitEvent) {
        e.preventDefault();
        onsave(titleValue.trim(), url === null ? undefined : urlValue.trim());
        open = false;
    }
</script>

<Dialog.Root bind:open>
    <Dialog.Content class="sm:max-w-md">
        <Dialog.Title>{heading}</Dialog.Title>
        <form onsubmit={submit} class="flex flex-col gap-3">
            <label class="flex flex-col gap-1 text-sm">
                Name
                <input
                    type="text"
                    bind:value={titleValue}
                    class="rounded border bg-background px-2 py-1"
                />
            </label>
            {#if url !== null}
                <label class="flex flex-col gap-1 text-sm">
                    Address
                    <input
                        type="url"
                        bind:value={urlValue}
                        class="rounded border bg-background px-2 py-1"
                    />
                </label>
            {/if}
            <div class="flex justify-end gap-2">
                <button
                    type="button"
                    onclick={() => (open = false)}
                    class="rounded border px-3 py-1 text-sm hover:bg-accent"
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    class="rounded bg-primary px-3 py-1 text-sm text-primary-foreground"
                >
                    Save
                </button>
            </div>
        </form>
    </Dialog.Content>
</Dialog.Root>