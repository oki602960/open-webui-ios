<script lang="ts">
        import { marked } from 'marked';
        import DOMPurify from 'dompurify';

        import { getContext } from 'svelte';
        import { fade } from 'svelte/transition';

        import { getChatList } from '$lib/apis/chats';
        import { updateFolderById } from '$lib/apis/folders';

        import {
                config,
                user,
                models as _models,
                temporaryChatEnabled,
                selectedFolder,
                chats,
                currentChatPage
        } from '$lib/stores';
        import { sanitizeResponseContent } from '$lib/utils';

        import AISuggestions from './AISuggestions.svelte';
        import Tooltip from '$lib/components/common/Tooltip.svelte';
        import EyeSlash from '$lib/components/icons/EyeSlash.svelte';
        import FolderPlaceholder from './Placeholder/FolderPlaceholder.svelte';
        import FolderTitle from './Placeholder/FolderTitle.svelte';

        const i18n = getContext('i18n');

        export let atSelectedModel: Model | undefined;
        export let selectedModels: [''];
        export let history;
        export let prompt = '';
        export let onSelect = (e) => {};

        let models = [];
        let selectedModelIdx = 0;

        $: if (selectedModels.length > 0) {
                selectedModelIdx = models.length - 1;
        }

        $: models = selectedModels.map((id) => $_models.find((m) => m.id === id));

        $: activeModelId =
                atSelectedModel?.id ??
                models[selectedModelIdx]?.id ??
                selectedModels[selectedModels.length - 1] ??
                null;

</script>

<div class="m-auto w-full max-w-6xl px-2 @2xl:px-20 py-24 lg:py-0 text-center">
        {#if $temporaryChatEnabled && !$selectedFolder}
                <div class="w-full flex flex-col justify-center items-center">
                        <div class="text-2xl font-light text-gray-800 dark:text-gray-100 font-primary">
                                {$i18n.t('Czat tymczasowy')}
                        </div>
                        <div class="mt-2 mb-6 px-4 lg:max-w-none lg:whitespace-nowrap text-sm font-normal text-gray-500 dark:text-gray-400">
                                {$i18n.t(
                                        'Ten czat nie będzie widoczny w historii ani nie będzie mógł być używany do trenowania naszych modeli. Ze względów bezpieczeństwa możemy przechowywać kopię przez maksymalnie 30 dni.'
                                )}
                        </div>
                </div>
        {:else}
                <div
                        class="w-full text-3xl text-gray-800 dark:text-gray-100 text-center flex items-center gap-4 font-primary"
                >
                        <div class="w-full flex flex-col justify-center items-center">
                                {#if $selectedFolder}
                                <FolderTitle
                                        folder={$selectedFolder}
                                        onUpdate={async (folder) => {
                                                await chats.set(await getChatList(localStorage.token, $currentChatPage));
                                                currentChatPage.set(1);
                                        }}
                                        onDelete={async () => {
                                                await chats.set(await getChatList(localStorage.token, $currentChatPage));
                                                currentChatPage.set(1);

                                                selectedFolder.set(null);
                                        }}
                                />
                        {:else}
                                <div class="flex flex-row justify-center gap-2.5 @sm:gap-3 w-fit px-5 max-w-xl">
                                        <div
                                                class="hidden lg:flex text-2xl @sm:text-2xl line-clamp-1 items-center font-light"
                                                in:fade={{ duration: 100 }}
                                        >
                                                <span class="line-clamp-1">W czym mogę pomóc?</span>
                                        </div>
                                </div>

                                <div class="flex mt-1 mb-2">
                                        <div in:fade={{ duration: 100, delay: 50 }}>
                                                {#if models[selectedModelIdx]?.info?.meta?.description ?? null}
                                                        <Tooltip
                                                                className=" w-fit"
                                                                content={DOMPurify.sanitize(
                                                                        marked.parse(
                                                                                sanitizeResponseContent(
                                                                                        models[selectedModelIdx]?.info?.meta?.description ?? ''
                                                                                ).replaceAll('\n', '<br>')
                                                                        )
                                                                )}
                                                                placement="top"
                                                        >
                                                                <div
                                                                        class="mt-0.5 px-2 text-sm font-normal text-gray-500 dark:text-gray-400 line-clamp-2 max-w-xl markdown"
                                                                >
                                                                        {@html DOMPurify.sanitize(
                                                                                marked.parse(
                                                                                        sanitizeResponseContent(
                                                                                                models[selectedModelIdx]?.info?.meta?.description ?? ''
                                                                                        ).replaceAll('\n', '<br>')
                                                                                )
                                                                        )}
                                                                </div>
                                                        </Tooltip>

                                                        {#if models[selectedModelIdx]?.info?.meta?.user}
                                                                <div class="mt-0.5 text-sm font-normal text-gray-400 dark:text-gray-500">
                                                                        By
                                                                        {#if models[selectedModelIdx]?.info?.meta?.user.community}
                                                                                <a
                                                                                        href="https://openwebui.com/m/{models[selectedModelIdx]?.info?.meta?.user
                                                                                                .username}"
                                                                                        >{models[selectedModelIdx]?.info?.meta?.user.name
                                                                                                ? models[selectedModelIdx]?.info?.meta?.user.name
                                                                                                : `@${models[selectedModelIdx]?.info?.meta?.user.username}`}</a
                                                                                >
                                                                        {:else}
                                                                                {models[selectedModelIdx]?.info?.meta?.user.name}
                                                                        {/if}
                                                                </div>
                                                        {/if}
                                                {/if}
                                        </div>
                                </div>
                        {/if}

                        </div>
                </div>
        {/if}

        {#if $selectedFolder}
                <div
                        class="mx-auto px-4 md:max-w-3xl md:px-6 font-primary min-h-62"
                        in:fade={{ duration: 200, delay: 200 }}
                >
                        <FolderPlaceholder folder={$selectedFolder} />
                </div>
        {/if}
</div>
