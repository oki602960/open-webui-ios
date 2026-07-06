<script lang="ts">
        import Fuse from 'fuse.js';
        import { getContext } from 'svelte';

        const i18n = getContext('i18n');

        export let suggestionPrompts = [];
        export let className = '';
        export let inputValue = '';
        export let onSelect = (e) => {};

        let sortedPrompts = [];

        const fuseOptions = {
                keys: ['content', 'title'],
                threshold: 0.5
        };

        let fuse;
        let filteredPrompts = [];

        $: fuse = new Fuse(sortedPrompts, fuseOptions);
        $: getFilteredPrompts(inputValue);

        function arraysEqual(a, b) {
                if (a.length !== b.length) return false;
                for (let i = 0; i < a.length; i++) {
                        if ((a[i].id ?? a[i].content) !== (b[i].id ?? b[i].content)) return false;
                }
                return true;
        }

        const getFilteredPrompts = (inputValue) => {
                if (inputValue.length > 500) {
                        filteredPrompts = [];
                } else {
                        const newFilteredPrompts =
                                inputValue.trim() && fuse
                                        ? fuse.search(inputValue.trim()).map((result) => result.item)
                                        : sortedPrompts;
                        if (!arraysEqual(filteredPrompts, newFilteredPrompts)) {
                                filteredPrompts = newFilteredPrompts;
                        }
                }
        };

        $: if (suggestionPrompts) {
                sortedPrompts = [...(suggestionPrompts ?? [])].sort(() => Math.random() - 0.5);
                getFilteredPrompts(inputValue);
        }
</script>

{#if filteredPrompts.length > 0}
        <div role="list" class="w-full {className} gap-2">
                {#each filteredPrompts as prompt, idx (prompt.id || `${prompt.content}-${idx}`)}
                        <!-- svelte-ignore a11y-no-interactive-element-to-noninteractive-role -->
                        <button
                                role="listitem"
                                class="waterfall flex flex-col justify-center flex-1 min-w-0 text-left px-3.5 py-2.5
                                        rounded-xl
                                        bg-[#f9f9f9] dark:bg-[#212121]
                                        hover:bg-[#ececec] dark:hover:bg-[#2a2a2a]
                                        transition-all duration-150"
                                style="animation-delay: {idx * 55}ms"
                                on:click={() => onSelect({ type: 'prompt', data: prompt.content })}
                        >
                                {#if prompt.title && (prompt.title[0] !== '' || prompt.title[1] !== '')}
                                        <span class="text-sm font-semibold text-neutral-900 dark:text-neutral-100 line-clamp-1 leading-snug">
                                                {prompt.title[0]}
                                        </span>
                                        <span class="text-sm font-normal text-neutral-400 dark:text-neutral-500 line-clamp-1 leading-snug">
                                                {prompt.title[1]}
                                        </span>
                                {:else}
                                        <span class="text-sm font-medium text-neutral-900 dark:text-neutral-100 line-clamp-2 leading-snug">
                                                {prompt.content}
                                        </span>
                                {/if}
                        </button>
                {/each}
        </div>
{/if}

<style>
        @keyframes fadeInUp {
                0%   { opacity: 0; transform: translateY(6px); }
                100% { opacity: 1; transform: translateY(0); }
        }

        .waterfall {
                opacity: 0;
                animation: fadeInUp 150ms ease forwards;
        }
</style>
