<script lang="ts">
        import { onMount, getContext, createEventDispatcher } from 'svelte';
        const i18n = getContext('i18n');
        const dispatch = createEventDispatcher();

        import {
                artifactCode,
                chatId,
                config,
                settings,
                showArtifacts,
                showControls,
                artifactContents
        } from '$lib/stores';
        import { injectCsp } from '$lib/utils/csp';
        import hljs from 'highlight.js';

        import Computer from '../icons/Computer.svelte';
        import Refresh from '../icons/Refresh.svelte';
        import ArrowRightToLine from '../icons/ArrowRightToLine.svelte';
        import Download from '../icons/Download.svelte';
        import Tooltip from '../common/Tooltip.svelte';
        import SvgPanZoom from '../common/SVGPanZoom.svelte';

        export let overlay = false;

        let contents: Array<{ type: string; content: string }> = [];
        let selectedContentIdx = 0;

        let showCode = true;
        let iframeElement: HTMLIFrameElement;

        const reloadIframe = () => {
                if (iframeElement) {
                        // eslint-disable-next-line no-self-assign
                        iframeElement.srcdoc = iframeElement.srcdoc;
                }
        };

        const iframeLoadHandler = () => {
                iframeElement.contentWindow.addEventListener(
                        'click',
                        function (e) {
                                const target = e.target.closest('a');
                                if (target && target.href) {
                                        e.preventDefault();
                                        const url = new URL(target.href, iframeElement.baseURI);
                                        if (url.origin === window.location.origin) {
                                                iframeElement.contentWindow.history.pushState(
                                                        null,
                                                        '',
                                                        url.pathname + url.search + url.hash
                                                );
                                        } else {
                                                console.info('External navigation blocked:', url.href);
                                        }
                                }
                        },
                        true
                );

                iframeElement.contentWindow.addEventListener('mouseenter', function (e) {
                        e.preventDefault();
                        iframeElement.contentWindow.addEventListener('dragstart', (event) => {
                                event.preventDefault();
                        });
                });
        };

        const showFullScreen = () => {
                if (!iframeElement) return;
                if (iframeElement.requestFullscreen) {
                        iframeElement.requestFullscreen();
                } else if (iframeElement.webkitRequestFullscreen) {
                        iframeElement.webkitRequestFullscreen();
                } else if (iframeElement.msRequestFullscreen) {
                        iframeElement.msRequestFullscreen();
                }
        };

        const downloadArtifact = () => {
                const blob = new Blob([contents[selectedContentIdx].content], { type: 'text/html' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `artifact-${$chatId}-${selectedContentIdx}.html`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
        };

        onMount(() => {
                const unsubscribeArtifactCode = artifactCode.subscribe((value) => {
                        if (contents) {
                                const codeIdx = contents.findIndex((content) => content.content.includes(value));
                                selectedContentIdx = codeIdx !== -1 ? codeIdx : 0;
                        }
                });

                const unsubscribeArtifactContents = artifactContents.subscribe((value) => {
                        const newContents = value ?? [];
                        console.log('Artifact contents updated:', newContents);

                        if (newContents.length === 0) {
                                showControls.set(false);
                                showArtifacts.set(false);
                                selectedContentIdx = 0;
                        } else if (newContents.length > contents.length) {
                                selectedContentIdx = newContents.length - 1;
                        }

                        contents = newContents;
                });

                return () => {
                        unsubscribeArtifactCode();
                        unsubscribeArtifactContents();
                };
        });
</script>

<div
        class="w-full h-full relative flex flex-col bg-white dark:bg-gray-900"
        id="artifacts-container"
>
        <div class="w-full h-full flex flex-col flex-1 relative">
                {#if contents.length > 0}
                        <!-- Toolbar -->
                        <div
                                class="pointer-events-auto z-20 flex items-center justify-between px-3 py-2 shrink-0 border-b border-gray-100 dark:border-gray-800"
                        >
                                <!-- Left: close + code/preview toggle -->
                                <div class="flex items-center gap-1">
                                        <Tooltip content={$i18n.t('Close')}>
                                                <button
                                                        class="p-1.5 rounded-lg transition-colors text-gray-500 dark:text-gray-400
                                                                hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-200"
                                                        on:click={() => {
                                                                dispatch('close');
                                                                showControls.set(false);
                                                                showArtifacts.set(false);
                                                        }}
                                                        aria-label={$i18n.t('Close')}
                                                >
                                                        <svg
                                                                xmlns="http://www.w3.org/2000/svg"
                                                                viewBox="0 0 24 24"
                                                                fill="none"
                                                                stroke="currentColor"
                                                                stroke-width="1.8"
                                                                class="size-4"
                                                        >
                                                                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
                                                        </svg>
                                                </button>
                                        </Tooltip>

                                        <button
                                                class="flex items-center gap-1.5 px-2 py-1.5 rounded-lg transition-colors text-sm text-gray-600 dark:text-gray-300
                                                        hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-800 dark:hover:text-gray-100"
                                                on:click={() => (showCode = !showCode)}
                                                aria-pressed={showCode}
                                        >
                                                <ArrowRightToLine className="size-4" strokeWidth="1.8" />
                                                <span>{showCode ? $i18n.t('Show preview') : $i18n.t('Show code')}</span>
                                        </button>
                                </div>

                                <!-- Right: actions -->
                                <div class="flex items-center gap-0.5">
                                        {#if contents[selectedContentIdx].type === 'iframe' && !showCode}
                                                <Tooltip content={$i18n.t('Open in full screen')}>
                                                        <button
                                                                class="p-1.5 rounded-lg transition-colors text-gray-500 dark:text-gray-400
                                                                        hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-200"
                                                                on:click={showFullScreen}
                                                                aria-label={$i18n.t('Open in full screen')}
                                                        >
                                                                <Computer className="size-4" strokeWidth="1.8" />
                                                        </button>
                                                </Tooltip>

                                                <Tooltip content={$i18n.t('Reload')}>
                                                        <button
                                                                class="p-1.5 rounded-lg transition-colors text-gray-500 dark:text-gray-400
                                                                        hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-200"
                                                                on:click={reloadIframe}
                                                                aria-label={$i18n.t('Reload')}
                                                        >
                                                                <Refresh className="size-4" strokeWidth="1.8" />
                                                        </button>
                                                </Tooltip>
                                        {/if}

                                        <Tooltip content={$i18n.t('Download')}>
                                                <button
                                                        class="p-1.5 rounded-lg transition-colors text-gray-500 dark:text-gray-400
                                                                hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-200"
                                                        on:click={downloadArtifact}
                                                        aria-label={$i18n.t('Download')}
                                                >
                                                        <Download className="size-4" strokeWidth="1.8" />
                                                </button>
                                        </Tooltip>
                                </div>
                        </div>
                {/if}

                {#if overlay}
                        <div class="absolute top-0 left-0 right-0 bottom-0 z-10"></div>
                {/if}

                <div class="flex-1 w-full h-full overflow-hidden">
                        <div class="h-full flex flex-col">
                                {#if contents.length > 0}
                                                <div class="max-w-full w-full h-full">
                                                        {#if showCode}
                                                                <div class="w-full h-full overflow-auto bg-[#f6f6f6] dark:bg-gray-900">
                                                                        <pre class="hljs p-4 px-5 text-sm w-full"><code class="whitespace-pre">{@html hljs.highlightAuto(contents[selectedContentIdx].content, ['xml','html','css','javascript']).value}</code></pre>
                                                                </div>
                                                        {:else if contents[selectedContentIdx].type === 'iframe'}
                                                                <iframe
                                                                        bind:this={iframeElement}
                                                                        title="Content"
                                                                        srcdoc={injectCsp(
                                                                                contents[selectedContentIdx].content,
                                                                                $config?.ui?.iframe_csp ?? ''
                                                                        )}
                                                                        class="w-full border-0 h-full rounded-none"
                                                                        sandbox="allow-scripts allow-downloads{($settings?.iframeSandboxAllowForms ?? false)
                                                                                ? ' allow-forms'
                                                                                : ''}{($settings?.iframeSandboxAllowSameOrigin ?? false)
                                                                                ? ' allow-same-origin'
                                                                                : ''}"
                                                                        on:load={iframeLoadHandler}
                                                                ></iframe>
                                                        {:else if contents[selectedContentIdx].type === 'svg'}
                                                                <SvgPanZoom
                                                                        className="w-full h-full max-h-full overflow-hidden"
                                                                        svg={contents[selectedContentIdx].content}
                                                                />
                                                        {/if}
                                                </div>
                                {:else}
                                        <div class="m-auto font-medium text-xs text-gray-400 dark:text-gray-500">
                                                {$i18n.t('No HTML, CSS, or JavaScript content found.')}
                                        </div>
                                {/if}
                        </div>
                </div>
        </div>
</div>
