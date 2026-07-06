<script lang="ts">
        import { marked } from 'marked';
        import DOMPurify from 'dompurify';

        import { config, user, models as _models, temporaryChatEnabled } from '$lib/stores';
        import { getContext } from 'svelte';

        import { blur, fade } from 'svelte/transition';

        import AISuggestions from './AISuggestions.svelte';
        import { sanitizeResponseContent } from '$lib/utils';
        import Tooltip from '$lib/components/common/Tooltip.svelte';
        import EyeSlash from '$lib/components/icons/EyeSlash.svelte';

        const i18n = getContext('i18n');

        export let modelIds = [];
        export let models = [];
        export let atSelectedModel;

        export let onSelect = (e) => {};

        let selectedModelIdx = 0;

        $: if (modelIds.length > 0) {
                selectedModelIdx = models.length - 1;
        }

        $: models = modelIds.map((id) => $_models.find((m) => m.id === id));

        $: activeModelId =
                atSelectedModel?.id ??
                models[selectedModelIdx]?.id ??
                modelIds[modelIds.length - 1] ??
                null;
</script>

<div class="m-auto w-full max-w-6xl px-8 lg:px-20">
        
                {#if $temporaryChatEnabled}
                        <Tooltip
                                content={$i18n.t("This chat won't appear in history and your messages will not be saved.")}
                                className="w-full flex justify-start mb-0.5"
                                placement="top"
                        >
                                <div class="flex items-center gap-2 text-gray-500 text-lg mt-2 w-fit">
                                        <EyeSlash strokeWidth="2.5" className="size-5" />{$i18n.t('Temporary Chat')}
                                </div>
                        </Tooltip>
                {/if}

                <div
                        class="hidden lg:flex mt-2 mb-4 text-3xl text-gray-800 dark:text-gray-100 text-left items-center gap-4 font-primary"
                >
                        <div>
                                <div class="capitalize line-clamp-1" in:fade={{ duration: 200 }}>
                                        {$i18n.t('Jak mogę ci pomóc?')}
                                </div>
                                <div in:fade={{ duration: 200, delay: 200 }}></div>
                        </div>
                </div>

                <div class="hidden lg:block w-full font-primary" in:fade={{ duration: 200, delay: 300 }}>
                        <AISuggestions modelId={activeModelId} {onSelect} />
                </div>
        </div>
