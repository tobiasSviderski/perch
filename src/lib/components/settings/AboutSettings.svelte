<script lang="ts">
    // Settings › About: version, what Perch keeps and sends, and feedback.
    import SettingsGroup from "./SettingsGroup.svelte";
    import { FEEDBACK_URL, version, reportDetails } from "$lib/about";
    import { spaces } from "$lib/spaces.svelte";
    import { welcome } from "$lib/welcome.svelte";

    const button = "rounded-md border px-3 py-1.5 text-sm hover:bg-accent";
    let copied = $state(false);

    async function copyDetails() {
        const tree = await browser.bookmarks.getTree();
        let count = 0;
        const walk = (n: Browser.bookmarks.BookmarkTreeNode) => {
            if (n.url) count++;
            n.children?.forEach(walk);
        };
        tree.forEach(walk);
        await navigator.clipboard.writeText(
            reportDetails({ Spaces: spaces.list.length, Bookmarks: count }),
        );
        copied = true;
        setTimeout(() => (copied = false), 2000);
    }
</script>

<h2 class="mb-6 text-base font-semibold">About</h2>
<div class="space-y-8">
    <SettingsGroup title="Perch">
        <div class="flex items-baseline justify-between gap-4 text-sm">
            <span>Your bookmarks as a new-tab board.</span>
            <span class="text-muted-foreground">Version {version()}</span>
        </div>
        <button class={button} onclick={() => (welcome.open = true)}>Show the welcome screen</button>
    </SettingsGroup>

    <SettingsGroup title="Privacy">
        <ul class="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            <li>Your bookmarks stay in Firefox. Perch reads and changes them there and keeps no copy elsewhere.</li>
            <li>Spaces, collections, widgets and settings are saved in this browser only.</li>
            <li>Perch has no account, no tracking and no analytics.</li>
            <li>
                Site icons come from the sites themselves, or from the DuckDuckGo or Google icon service if
                you chose one in Settings › Icons. That service sees the site's address, not who you are.
            </li>
            <li>History is read only when you open the History tab, and only after you allow it.</li>
        </ul>
    </SettingsGroup>

    <SettingsGroup title="Feedback">
        <p class="text-sm text-muted-foreground">
            Missing something, or found a problem? Copy the details below and include them, so it can be
            reproduced.
        </p>
        <div class="flex flex-wrap gap-2">
            {#if FEEDBACK_URL}
                <a class={button} href={FEEDBACK_URL} target="_blank" rel="noreferrer">
                    Suggest a feature or report a problem
                </a>
            {/if}
            <button class={button} onclick={copyDetails}>
                {copied ? "Copied" : "Copy details for a report"}
            </button>
        </div>
    </SettingsGroup>
</div>
