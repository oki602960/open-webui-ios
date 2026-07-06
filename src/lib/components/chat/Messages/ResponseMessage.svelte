<script lang="ts">
        import { toast } from 'svelte-sonner';
        import dayjs from 'dayjs';

        import { createEventDispatcher, onDestroy } from 'svelte';
        import { onMount, tick, getContext } from 'svelte';
        import type { Writable } from 'svelte/store';
        import type { i18n as i18nType, t } from 'i18next';

        const i18n = getContext<Writable<i18nType>>('i18n');

        const dispatch = createEventDispatcher();

        import { createNewFeedback, getFeedbackById, updateFeedbackById } from '$lib/apis/evaluations';
        import { getChatById } from '$lib/apis/chats';
        import { generateTags } from '$lib/apis';

        import {
                audioQueue,
                config,
                models,
                settings,
                temporaryChatEnabled,
                TTSWorker,
                user
        } from '$lib/stores';
        import { synthesizeOpenAISpeech } from '$lib/apis/audio';
        import { imageGenerations } from '$lib/apis/images';
        import {
                copyToClipboard as _copyToClipboard,
                approximateToHumanReadable,
                getMessageContentParts,
                sanitizeResponseContent,
                createMessagesList,
                formatDate,
                removeDetails,
                removeAllDetails
        } from '$lib/utils';
        import { WEBUI_API_BASE_URL, WEBUI_BASE_URL } from '$lib/constants';
        import equal from 'fast-deep-equal';

        import Name from './Name.svelte';
        import ProfileImage from './ProfileImage.svelte';
        import Skeleton from './Skeleton.svelte';
        import Image from '$lib/components/common/Image.svelte';
        import Tooltip from '$lib/components/common/Tooltip.svelte';
        import RateComment from './RateComment.svelte';
        import Spinner from '$lib/components/common/Spinner.svelte';
        import WebSearchResults from './ResponseMessage/WebSearchResults.svelte';
        import Sparkles from '$lib/components/icons/Sparkles.svelte';

        import DeleteConfirmDialog from '$lib/components/common/ConfirmDialog.svelte';

        import Error from './Error.svelte';
        import Citations from './Citations.svelte';
        import CodeExecutions from './CodeExecutions.svelte';
        import ContentRenderer from './ContentRenderer.svelte';
        import { KokoroWorker } from '$lib/workers/KokoroWorker';
        import FileItem from '$lib/components/common/FileItem.svelte';
        import FollowUps from './ResponseMessage/FollowUps.svelte';
        import { fade } from 'svelte/transition';
        import { flyAndScale } from '$lib/utils/transitions';
        import RegenerateMenu from './ResponseMessage/RegenerateMenu.svelte';
        import StatusHistory from './ResponseMessage/StatusHistory.svelte';
        import FullHeightIframe from '$lib/components/common/FullHeightIframe.svelte';
        import OutputEditView from './OutputEditView.svelte';

        interface MessageType {
                id: string;
                model: string;
                content: string;
                files?: { type: string; url: string }[];
                timestamp: number;
                role: string;
                statusHistory?: {
                        done: boolean;
                        action: string;
                        description: string;
                        urls?: string[];
                        query?: string;
                }[];
                status?: {
                        done: boolean;
                        action: string;
                        description: string;
                        urls?: string[];
                        query?: string;
                };
                done: boolean;
                error?: boolean | { content: string };
                sources?: string[];
                code_executions?: {
                        uuid: string;
                        name: string;
                        code: string;
                        language?: string;
                        result?: {
                                error?: string;
                                output?: string;
                                files?: { name: string; url: string }[];
                        };
                }[];
                info?: {
                        openai?: boolean;
                        prompt_tokens?: number;
                        completion_tokens?: number;
                        total_tokens?: number;
                        eval_count?: number;
                        eval_duration?: number;
                        prompt_eval_count?: number;
                        prompt_eval_duration?: number;
                        total_duration?: number;
                        load_duration?: number;
                        usage?: unknown;
                };
                annotation?: { type: string; rating: number };
        }

        export let chatId = '';
        export let history;
        export let messageId;
        export let selectedModels = [];

        let message: MessageType = structuredClone(history.messages[messageId]);
        $: if (history.messages) {
                const source = history.messages[messageId];
                if (source) {
                        // Fast path: O(1) check on the fields that change most often (content during streaming, done at end)
                        // Avoids 2x O(n) JSON.stringify calls that are always true during streaming anyway
                        if (message.content !== source.content || message.done !== source.done) {
                                message = structuredClone(source);
                        } else if (!equal(message, source)) {
                                // Slow path: full comparison for infrequent changes (sources, annotations, status, etc.)
                                message = structuredClone(source);
                        }
                }
        }

        export let siblings;

        export let setInputText: Function = () => {};
        export let gotoMessage: Function = () => {};
        export let showPreviousMessage: Function;
        export let showNextMessage: Function;

        export let updateChat: Function;
        export let editMessage: Function;
        export let saveMessage: Function;
        export let rateMessage: Function;
        export let actionMessage: Function;
        export let deleteMessage: Function;

        export let submitMessage: Function;
        export let continueResponse: Function;
        export let regenerateResponse: Function;

        export let addMessages: Function;

        export let isLastMessage = true;
        export let readOnly = false;
        export let editCodeBlock = true;
        export let topPadding = false;

        let citationsElement: HTMLDivElement;

        let contentContainerElement: HTMLDivElement;
        let buttonsContainerElement: HTMLDivElement;
        let showDeleteConfirm = false;

        let model = null;
        $: model = $models.find((m) => m.id === message.model);

        $: statusEntries = message?.statusHistory ?? [...(message?.status ? [message?.status] : [])];
        $: hasVisibleStatus =
                (model?.info?.meta?.capabilities?.status_updates ?? true) &&
                statusEntries.length > 0 &&
                !(statusEntries.at(-1)?.hidden ?? false);

        let edit = false;
        let editedContent = '';
        let editedOutput: any[] | null = null;
        let editTextAreaElement: HTMLTextAreaElement;

        let messageIndexEdit = false;

        let speaking = false;
        let speakingIdx: number | undefined;

        let loadingSpeech = false;
        let speakAbort: AbortController | null = null;

        let showRateComment = false;

        const copyToClipboard = async (text) => {
                text = removeAllDetails(text);

                if (($config?.ui?.response_watermark ?? '').trim() !== '') {
                        text = `${text}\n\n${$config?.ui?.response_watermark}`;
                }

                const res = await _copyToClipboard(text, null, $settings?.copyFormatted ?? false);
                if (res) {
                        toast.success($i18n.t('Copying to clipboard was successful!'));
                }
        };

        const stopAudio = () => {
                speakAbort?.abort();
                speakAbort = null;

                try {
                        speechSynthesis.cancel();
                        $audioQueue?.stop();
                } catch {}

                speaking = false;
                speakingIdx = undefined;
                loadingSpeech = false;
        };

        // Resolve voice: model-specific > user settings > config default
        const getVoiceId = () =>
                model?.info?.meta?.tts?.voice ??
                ($settings?.audio?.tts?.defaultVoice === $config.audio.tts.voice
                        ? ($settings?.audio?.tts?.voice ?? $config?.audio?.tts?.voice)
                        : $config?.audio?.tts?.voice);

        const speak = async () => {
                if (!(message?.content ?? '').trim().length) {
                        toast.info($i18n.t('No content to speak'));
                        return;
                }

                stopAudio();
                speakAbort = new AbortController();
                const { signal } = speakAbort;

                speaking = true;
                const content = removeAllDetails(message.content);

                if ($config.audio.tts.engine === '') {
                        let voices = [];
                        const getVoicesLoop = setInterval(() => {
                                voices = speechSynthesis.getVoices();
                                if (voices.length > 0) {
                                        clearInterval(getVoicesLoop);

                                        const voice = voices.find((v) => v.voiceURI === getVoiceId());
                                        const speech = new SpeechSynthesisUtterance(content);
                                        speech.rate = $settings.audio?.tts?.playbackRate ?? 1;

                                        speech.onend = () => {
                                                speaking = false;
                                                if ($settings.conversationMode) {
                                                        document.getElementById('voice-input-button')?.click();
                                                }
                                        };

                                        if (voice) {
                                                speech.voice = voice;
                                        }

                                        speechSynthesis.speak(speech);
                                }
                        }, 100);
                } else {
                        $audioQueue.setId(`${message.id}`);
                        $audioQueue.setPlaybackRate($settings.audio?.tts?.playbackRate ?? 1);
                        $audioQueue.onStopped = () => {
                                speaking = false;
                                speakingIdx = undefined;
                        };

                        loadingSpeech = true;
                        const messageContentParts: string[] = getMessageContentParts(
                                content,
                                $config?.audio?.tts?.split_on ?? 'punctuation'
                        );

                        if (!messageContentParts.length) {
                                toast.info($i18n.t('No content to speak'));
                                speaking = false;
                                loadingSpeech = false;
                                return;
                        }

                        const voiceId = getVoiceId();
                        console.debug('Prepared message content for TTS', messageContentParts, 'voice:', voiceId);

                        if ($settings.audio?.tts?.engine === 'browser-kokoro') {
                                if (!$TTSWorker) {
                                        await TTSWorker.set(
                                                new KokoroWorker({
                                                        dtype: $settings.audio?.tts?.engineConfig?.dtype ?? 'fp32'
                                                })
                                        );

                                        await $TTSWorker.init();
                                }

                                for (const [, sentence] of messageContentParts.entries()) {
                                        if (signal.aborted) return;

                                        const url = await $TTSWorker
                                                .generate({ text: sentence, voice: voiceId })
                                                .catch((error) => {
                                                        console.error(error);
                                                        toast.error(`${error}`);
                                                        speaking = false;
                                                        loadingSpeech = false;
                                                });

                                        if (signal.aborted) return;

                                        if (url && speaking) {
                                                $audioQueue.enqueue(url);
                                                loadingSpeech = false;
                                        }
                                }
                        } else {
                                for (const [, sentence] of messageContentParts.entries()) {
                                        if (signal.aborted) return;

                                        const res = await synthesizeOpenAISpeech(localStorage.token, voiceId, sentence).catch(
                                                (error) => {
                                                        console.error(error);
                                                        toast.error(`${error}`);
                                                        speaking = false;
                                                        loadingSpeech = false;
                                                }
                                        );

                                        if (signal.aborted) return;

                                        if (res && speaking) {
                                                const blob = await res.blob();
                                                const url = URL.createObjectURL(blob);
                                                $audioQueue.enqueue(url);
                                                loadingSpeech = false;
                                        }
                                }
                        }
                }
        };

        let preprocessedDetailsCache = [];

        function preprocessForEditing(content: string): string {
                // Replace <details>...</details> with unique ID placeholder
                const detailsBlocks = [];
                let i = 0;

                content = content.replace(/<details[\s\S]*?<\/details>/gi, (match) => {
                        detailsBlocks.push(match);
                        return `<details id="__DETAIL_${i++}__"/>`;
                });

                // Store original blocks in the editedContent or globally (see merging later)
                preprocessedDetailsCache = detailsBlocks;

                return content;
        }

        function postprocessAfterEditing(content: string): string {
                const restoredContent = content.replace(
                        /<details id="__DETAIL_(\d+)__"\/>/g,
                        (_, index) => preprocessedDetailsCache[parseInt(index)] || ''
                );

                return restoredContent;
        }

        /** Extract plain text from output items for immediate display after edit.
         *  NOT a serialize_output port — just grabs text parts. Backend re-serializes
         *  the full rich content (with <details> blocks) on save. */
        function extractTextFromOutput(output: any[]): string {
                return output
                        .filter((item) => item.type === 'message')
                        .flatMap((item) => (item.content ?? []).map((p: any) => p.text ?? ''))
                        .join('\n')
                        .trim();
        }

        const editMessageHandler = async () => {
                edit = true;

                if (message.output?.length) {
                        // Structured edit: use the block editor
                        editedOutput = structuredClone(message.output);
                } else {
                        // Legacy text edit: use the textarea
                        editedContent = preprocessForEditing(message.content);
                }

                await tick();

                if (!editedOutput && editTextAreaElement) {
                        const messagesContainer = document.getElementById('messages-container');
                        const savedScrollTop = messagesContainer?.scrollTop;

                        editTextAreaElement.style.height = '';
                        editTextAreaElement.style.height = `${editTextAreaElement.scrollHeight}px`;

                        if (messagesContainer) messagesContainer.scrollTop = savedScrollTop;
                }
        };

        const editMessageConfirmHandler = async () => {
                if (editedOutput) {
                        // Structured edit: keep original rich content for immediate display;
                        // backend will re-derive content from output on save.
                        editMessage(message.id, { content: message.content, output: editedOutput }, false);
                } else {
                        // Legacy text edit
                        const messageContent = postprocessAfterEditing(editedContent ?? '');
                        editMessage(message.id, { content: messageContent }, false);
                }

                edit = false;
                editedContent = '';
                editedOutput = null;

                await tick();
        };

        const saveAsCopyHandler = async () => {
                if (editedOutput) {
                        editMessage(message.id, { content: message.content, output: editedOutput });
                } else {
                        const messageContent = postprocessAfterEditing(editedContent ?? '');
                        editMessage(message.id, { content: messageContent });
                }

                edit = false;
                editedContent = '';
                editedOutput = null;

                await tick();
        };

        const cancelEditMessage = async () => {
                edit = false;
                editedContent = '';
                editedOutput = null;
                await tick();
        };

        let feedbackLoading = false;

        const feedbackHandler = async (rating: number | null = null, details: object | null = null) => {
                feedbackLoading = true;
                console.log('Feedback', rating, details);

                const updatedMessage = {
                        ...message,
                        annotation: {
                                ...(message?.annotation ?? {}),
                                ...(rating !== null ? { rating: rating } : {}),
                                ...(details ? details : {})
                        }
                };

                const chat = await getChatById(localStorage.token, chatId).catch((error) => {
                        toast.error(`${error}`);
                });
                if (!chat) {
                        return;
                }

                const messages = createMessagesList(history, message.id);

                let feedbackItem = {
                        type: 'rating',
                        data: {
                                ...(updatedMessage?.annotation ? updatedMessage.annotation : {}),
                                model_id: message?.selectedModelId ?? message.model,
                                ...(history.messages[message.parentId].childrenIds.length > 1
                                        ? {
                                                        sibling_model_ids: history.messages[message.parentId].childrenIds
                                                                .filter((id) => id !== message.id)
                                                                .map((id) => history.messages[id]?.selectedModelId ?? history.messages[id].model)
                                                }
                                        : {})
                        },
                        meta: {
                                arena: message ? message.arena : false,
                                model_id: message.model,
                                message_id: message.id,
                                message_index: messages.length,
                                chat_id: chatId
                        },
                        snapshot: {
                                chat: chat
                        }
                };

                const baseModels = [
                        feedbackItem.data.model_id,
                        ...(feedbackItem.data.sibling_model_ids ?? [])
                ].reduce((acc, modelId) => {
                        const model = $models.find((m) => m.id === modelId);
                        if (model) {
                                acc[model.id] = model?.info?.base_model_id ?? null;
                        } else {
                                // Log or handle cases where corresponding model is not found
                                console.warn(`Model with ID ${modelId} not found`);
                        }
                        return acc;
                }, {});
                feedbackItem.meta.base_models = baseModels;

                let feedback = null;
                if (message?.feedbackId) {
                        feedback = await updateFeedbackById(
                                localStorage.token,
                                message.feedbackId,
                                feedbackItem
                        ).catch((error) => {
                                toast.error(`${error}`);
                        });
                } else {
                        feedback = await createNewFeedback(localStorage.token, feedbackItem).catch((error) => {
                                toast.error(`${error}`);
                        });

                        if (feedback) {
                                updatedMessage.feedbackId = feedback.id;
                        }
                }

                console.log(updatedMessage);
                saveMessage(message.id, updatedMessage);

                await tick();

                if (!details) {
                        showRateComment = true;

                        if (!updatedMessage.annotation?.tags && (message?.content ?? '') !== '') {
                                // attempt to generate tags
                                const tags = await generateTags(localStorage.token, message.model, messages, chatId).catch(
                                        (error) => {
                                                console.error(error);
                                                return [];
                                        }
                                );
                                console.log(tags);

                                if (tags) {
                                        updatedMessage.annotation.tags = tags;
                                        feedbackItem.data.tags = tags;

                                        saveMessage(message.id, updatedMessage);
                                        await updateFeedbackById(
                                                localStorage.token,
                                                updatedMessage.feedbackId,
                                                feedbackItem
                                        ).catch((error) => {
                                                toast.error(`${error}`);
                                        });
                                }
                        }
                }

                feedbackLoading = false;
        };

        const deleteMessageHandler = async () => {
                deleteMessage(message.id);
        };

        $: if (!edit) {
                (async () => {
                        await tick();
                })();
        }

        const buttonsWheelHandler = (event: WheelEvent) => {
                if (buttonsContainerElement) {
                        if (buttonsContainerElement.scrollWidth <= buttonsContainerElement.clientWidth) {
                                // If the container is not scrollable, horizontal scroll
                                return;
                        } else {
                                event.preventDefault();

                                if (event.deltaY !== 0) {
                                        // Adjust horizontal scroll position based on vertical scroll
                                        buttonsContainerElement.scrollLeft += event.deltaY;
                                }
                        }
                }
        };

        const contentCopyHandler = (e) => {
                if (contentContainerElement) {
                        e.preventDefault();
                        // Get the selected HTML
                        const selection = window.getSelection();
                        const range = selection.getRangeAt(0);
                        const tempDiv = document.createElement('div');

                        // Remove background, color, and font styles
                        tempDiv.appendChild(range.cloneContents());

                        tempDiv.querySelectorAll('table').forEach((table) => {
                                table.style.borderCollapse = 'collapse';
                                table.style.width = 'auto';
                                table.style.tableLayout = 'auto';
                        });

                        tempDiv.querySelectorAll('th').forEach((th) => {
                                th.style.whiteSpace = 'nowrap';
                                th.style.padding = '4px 8px';
                        });

                        // Put cleaned HTML + plain text into clipboard
                        e.clipboardData.setData('text/html', tempDiv.innerHTML);
                        e.clipboardData.setData('text/plain', selection.toString());
                }
        };

        onMount(async () => {
                // console.log('ResponseMessage mounted');

                await tick();
                if (buttonsContainerElement) {
                        buttonsContainerElement.addEventListener('wheel', buttonsWheelHandler);
                }

                if (contentContainerElement) {
                        contentContainerElement.addEventListener('copy', contentCopyHandler);
                }
        });

        onDestroy(() => {
                if (buttonsContainerElement) {
                        buttonsContainerElement.removeEventListener('wheel', buttonsWheelHandler);
                }

                if (contentContainerElement) {
                        contentContainerElement.removeEventListener('copy', contentCopyHandler);
                }
        });
</script>

<DeleteConfirmDialog
        bind:show={showDeleteConfirm}
        title={$i18n.t('Delete message?')}
        on:confirm={() => {
                deleteMessageHandler();
        }}
/>

{#key message.id}
        <div
                class=" flex w-full message-{message.id}"
                id="message-{message.id}"
                dir={$settings.chatDirection}
                style="scroll-margin-top: 3rem;"
        >


                <div class="flex-auto w-0 pl-0 md:pl-1 relative">
                        <Name>


                                {#if message.timestamp}
                                        <div
                                                class="self-center text-xs font-medium first-letter:capitalize ml-0.5 translate-y-[1px] {($settings?.highContrastMode ??
                                                false)
                                                        ? 'dark:text-gray-100 text-gray-900'
                                                        : 'invisible group-hover:visible transition text-gray-400'}"
                                        >
                                                <Tooltip content={dayjs(message.timestamp * 1000).format('LLLL')}>
                                                        <span class="line-clamp-1"
                                                                >{$i18n.t(formatDate(message.timestamp * 1000), {
                                                                        LOCALIZED_TIME: dayjs(message.timestamp * 1000).format('LT'),
                                                                        LOCALIZED_DATE: dayjs(message.timestamp * 1000).format('L')
                                                                })}</span
                                                        >
                                                </Tooltip>
                                        </div>
                                {/if}
                        </Name>

                        <div>
                                <div class="chat-{message.role} w-full min-w-full markdown-prose text-black font-medium dark:text-white">
                                        <div>
                                                {#if model?.info?.meta?.capabilities?.status_updates ?? true}
                                                        <StatusHistory statusHistory={message?.statusHistory} />
                                                {/if}

                                                {#if message?.files && message.files?.filter( (f) => ['image', 'file'].includes(f.type) ).length > 0}
                                                        <div
                                                                class="my-1 w-full flex overflow-x-auto gap-2 flex-wrap"
                                                                dir={$settings?.chatDirection ?? 'auto'}
                                                        >
                                                                {#each message.files.filter((f) => ['image', 'file'].includes(f.type)) as file}
                                                                        <div>
                                                                                {#if file.type === 'image' || (file?.content_type ?? '').startsWith('image/')}
                                                                                        <Image src={file.url} alt={message.content} />
                                                                                {:else}
                                                                                        <FileItem
                                                                                                item={file}
                                                                                                url={file.url}
                                                                                                name={file.name}
                                                                                                type={file.type}
                                                                                                size={file?.size}
                                                                                                small={true}
                                                                                        />
                                                                                {/if}
                                                                        </div>
                                                                {/each}
                                                        </div>
                                                {/if}

                                                {#if message?.embeds && message.embeds.length > 0}
                                                        <div
                                                                class="my-1 w-full flex overflow-x-auto gap-2 flex-wrap"
                                                                id={`${message.id}-embeds-container`}
                                                        >
                                                                {#each message.embeds as embed, idx}
                                                                        <div class="my-2 w-full" id={`${message.id}-embeds-${idx}`}>
                                                                                <FullHeightIframe
                                                                                        src={embed}
                                                                                        allowScripts={true}
                                                                                        allowForms={true}
                                                                                        allowSameOrigin={$settings?.iframeSandboxAllowSameOrigin ?? false}
                                                                                        allowPopups={true}
                                                                                />
                                                                        </div>
                                                                {/each}
                                                        </div>
                                                {/if}

                                                {#if edit === true}
                                                        <div class="w-full bg-gray-50 dark:bg-gray-800 rounded-3xl px-3 py-3 my-2">
                                                                {#if editedOutput}
                                                                        <!-- Structured output editor (visual + JSON toggle) -->
                                                                        <OutputEditView
                                                                                output={editedOutput}
                                                                                onChange={(updated) => {
                                                                                        editedOutput = updated;
                                                                                }}
                                                                        />
                                                                {:else}
                                                                        <!-- Legacy textarea for messages without output -->
                                                                        <textarea
                                                                                id="message-edit-{message.id}"
                                                                                bind:this={editTextAreaElement}
                                                                                class=" bg-transparent outline-hidden w-full resize-none"
                                                                                bind:value={editedContent}
                                                                                on:input={(e) => {
                                                                                        const messagesContainer = document.getElementById('messages-container');
                                                                                        const savedScrollTop = messagesContainer?.scrollTop;

                                                                                        e.target.style.height = '';
                                                                                        e.target.style.height = `${e.target.scrollHeight}px`;

                                                                                        if (messagesContainer) messagesContainer.scrollTop = savedScrollTop;
                                                                                }}
                                                                                on:keydown={(e) => {
                                                                                        if (e.key === 'Escape') {
                                                                                                document.getElementById('close-edit-message-button')?.click();
                                                                                        }

                                                                                        const isCmdOrCtrlPressed = e.metaKey || e.ctrlKey;
                                                                                        const isEnterPressed = e.key === 'Enter';

                                                                                        if (isCmdOrCtrlPressed && isEnterPressed) {
                                                                                                document.getElementById('confirm-edit-message-button')?.click();
                                                                                        }
                                                                                }}
                                                                        />
                                                                {/if}

                                                                <div class=" mt-2 mb-1 flex justify-between text-sm font-medium">
                                                                        <div>
                                                                                <button
                                                                                        id="save-new-message-button"
                                                                                        class="px-3.5 py-1.5 bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700 border border-gray-100 dark:border-gray-700 text-gray-700 dark:text-gray-200 transition rounded-3xl"
                                                                                        on:click={() => {
                                                                                                saveAsCopyHandler();
                                                                                        }}
                                                                                >
                                                                                        {$i18n.t('Save As Copy')}
                                                                                </button>
                                                                        </div>

                                                                        <div class="flex space-x-1.5">
                                                                                <button
                                                                                        id="close-edit-message-button"
                                                                                        class="px-3.5 py-1.5 bg-white dark:bg-gray-900 hover:bg-gray-100 text-gray-800 dark:text-gray-100 transition rounded-3xl"
                                                                                        on:click={() => {
                                                                                                cancelEditMessage();
                                                                                        }}
                                                                                >
                                                                                        {$i18n.t('Cancel')}
                                                                                </button>

                                                                                <button
                                                                                        id="confirm-edit-message-button"
                                                                                        class="px-3.5 py-1.5 bg-gray-900 dark:bg-white hover:bg-gray-850 text-gray-100 dark:text-gray-800 transition rounded-3xl"
                                                                                        on:click={() => {
                                                                                                editMessageConfirmHandler();
                                                                                        }}
                                                                                >
                                                                                        {$i18n.t('Save')}
                                                                                </button>
                                                                        </div>
                                                                </div>
                                                        </div>
                                                {/if}

                                                <div
                                                        bind:this={contentContainerElement}
                                                        class="w-full flex flex-col relative {edit ? 'hidden' : ''}"
                                                        id="response-content-container"
                                                >
                                                        {#if message.content === '' && !message.done && !message.error && !hasVisibleStatus}
                                                                <Skeleton />
                                                        {:else if message.content && message.error !== true}
                                                                <!-- always show message contents even if there's an error -->
                                                                <!-- unless message.error === true which is legacy error handling, where the error message is stored in message.content -->
                                                                <ContentRenderer
                                                                        id={`${chatId}-${message.id}`}
                                                                        content={message.content}
                                                                        sources={message.sources}
                                                                        floatingButtons={message?.done &&
                                                                                !readOnly &&
                                                                                ($settings?.showFloatingActionButtons ?? true)}
                                                                        save={!readOnly}
                                                                        preview={!readOnly}
                                                                        {editCodeBlock}
                                                                        {topPadding}
                                                                        done={($settings?.chatFadeStreamingText ?? true)
                                                                                ? (message?.done ?? false)
                                                                                : true}
                                                                        {model}
                                                                        onTaskClick={async (e) => {
                                                                                console.log(e);
                                                                        }}
                                                                        onSourceClick={async (id) => {
                                                                                console.log(id);

                                                                                if (citationsElement) {
                                                                                        citationsElement?.showSourceModal(id);
                                                                                }
                                                                        }}
                                                                        onSetInputText={(text) => {
                                                                                setInputText(text);
                                                                        }}
                                                                        onSave={({ raw, oldContent, newContent }) => {
                                                                                history.messages[message.id].content = history.messages[
                                                                                        message.id
                                                                                ].content.replace(raw, raw.replace(oldContent, newContent));

                                                                                updateChat();
                                                                        }}
                                                                />
                                                        {/if}

                                                        {#if message?.error}
                                                                <Error content={message?.error?.content ?? message.content} />
                                                        {/if}

                                                        {#if (message?.sources || message?.citations) && (model?.info?.meta?.capabilities?.citations ?? true)}
                                                                <Citations
                                                                        bind:this={citationsElement}
                                                                        id={message?.id}
                                                                        {chatId}
                                                                        sources={message?.sources ?? message?.citations}
                                                                        {readOnly}
                                                                />
                                                        {/if}

                                                        {#if message.code_executions}
                                                                <CodeExecutions codeExecutions={message.code_executions} />
                                                        {/if}
                                                </div>
                                        </div>
                                </div>

                                {#if !edit}
                                        <div
                                                bind:this={buttonsContainerElement}
                                                class="flex justify-start overflow-x-auto buttons text-gray-600 dark:text-gray-500 mt-0.5"
                                        >
                                                {#if message.done || siblings.length > 1}
                                                        {#if siblings.length > 1}
                                                                <div class="flex self-center min-w-fit" dir="ltr">
                                                                        <button
                                                                                aria-label={$i18n.t('Previous message')}
                                                                                class="self-center p-1 hover:bg-black/5 dark:hover:bg-white/5 dark:hover:text-white hover:text-black rounded-md transition"
                                                                                on:click={() => {
                                                                                        showPreviousMessage(message);
                                                                                }}
                                                                        >
                                                                                <svg
                                                                                        aria-hidden="true"
                                                                                        xmlns="http://www.w3.org/2000/svg"
                                                                                        fill="none"
                                                                                        viewBox="0 0 24 24"
                                                                                        stroke="currentColor"
                                                                                        stroke-width="2.5"
                                                                                        class="size-3.5"
                                                                                >
                                                                                        <path
                                                                                                stroke-linecap="round"
                                                                                                stroke-linejoin="round"
                                                                                                d="M15.75 19.5 8.25 12l7.5-7.5"
                                                                                        />
                                                                                </svg>
                                                                        </button>

                                                                        {#if messageIndexEdit}
                                                                                <div
                                                                                        class="text-sm flex justify-center font-semibold self-center dark:text-gray-100 min-w-fit"
                                                                                >
                                                                                        <input
                                                                                                id="message-index-input-{message.id}"
                                                                                                type="number"
                                                                                                value={siblings.indexOf(message.id) + 1}
                                                                                                min="1"
                                                                                                max={siblings.length}
                                                                                                on:focus={(e) => {
                                                                                                        e.target.select();
                                                                                                }}
                                                                                                on:blur={(e) => {
                                                                                                        gotoMessage(message, e.target.value - 1);
                                                                                                        messageIndexEdit = false;
                                                                                                }}
                                                                                                on:keydown={(e) => {
                                                                                                        if (e.key === 'Enter') {
                                                                                                                gotoMessage(message, e.target.value - 1);
                                                                                                                messageIndexEdit = false;
                                                                                                        }
                                                                                                }}
                                                                                                class="bg-transparent font-semibold self-center dark:text-gray-100 min-w-fit outline-hidden"
                                                                                        />/{siblings.length}
                                                                                </div>
                                                                        {:else}
                                                                                <!-- svelte-ignore a11y-no-static-element-interactions -->
                                                                                <div
                                                                                        class="text-sm tracking-widest font-semibold self-center dark:text-gray-100 min-w-fit"
                                                                                        on:dblclick={async () => {
                                                                                                messageIndexEdit = true;

                                                                                                await tick();
                                                                                                const input = document.getElementById(`message-index-input-${message.id}`);
                                                                                                if (input) {
                                                                                                        input.focus();
                                                                                                        input.select();
                                                                                                }
                                                                                        }}
                                                                                >
                                                                                        {siblings.indexOf(message.id) + 1}/{siblings.length}
                                                                                </div>
                                                                        {/if}

                                                                        <button
                                                                                class="self-center p-1 hover:bg-black/5 dark:hover:bg-white/5 dark:hover:text-white hover:text-black rounded-md transition"
                                                                                on:click={() => {
                                                                                        showNextMessage(message);
                                                                                }}
                                                                                aria-label={$i18n.t('Next message')}
                                                                        >
                                                                                <svg
                                                                                        xmlns="http://www.w3.org/2000/svg"
                                                                                        fill="none"
                                                                                        aria-hidden="true"
                                                                                        viewBox="0 0 24 24"
                                                                                        stroke="currentColor"
                                                                                        stroke-width="2.5"
                                                                                        class="size-3.5"
                                                                                >
                                                                                        <path
                                                                                                stroke-linecap="round"
                                                                                                stroke-linejoin="round"
                                                                                                d="m8.25 4.5 7.5 7.5-7.5 7.5"
                                                                                        />
                                                                                </svg>
                                                                        </button>
                                                                </div>
                                                        {/if}

                                                        {#if message.done}
                                                                {#if !readOnly}
                                                                        {#if $user?.role === 'user' ? ($user?.permissions?.chat?.edit ?? true) : true}
                                                                                <Tooltip content={$i18n.t('Edit')} placement="bottom">
                                                                                        <button
                                                                                                aria-label={$i18n.t('Edit')}
                                                                                                class="{isLastMessage || ($settings?.highContrastMode ?? false)
                                                                                                        ? 'visible'
                                                                                                        : 'invisible group-hover:visible'} p-1.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg dark:hover:text-white hover:text-black transition"
                                                                                                on:click={() => {
                                                                                                        editMessageHandler();
                                                                                                }}
                                                                                        >
                                                                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" class="w-4 h-4"><path d="M18.293 5.70712C17.3028 4.71693 15.6974 4.71693 14.7072 5.70712L14.4143 6.00001L18.0001 9.5858L18.293 9.2929C19.2832 8.30272 19.2832 6.69731 18.293 5.70712ZM16.5859 11L13.0001 7.41422L7.15744 13.2569C6.59313 13.8212 6.40354 14.0164 6.25776 14.2298C6.11763 14.4349 6.00352 14.6566 5.91806 14.8899C5.82914 15.1325 5.78049 15.4003 5.64929 16.1875L5.21663 18.7835L7.8126 18.3508C8.5998 18.2196 8.86755 18.1709 9.1102 18.082C9.34345 17.9966 9.56519 17.8825 9.77031 17.7423C9.9837 17.5965 10.1789 17.407 10.7432 16.8426L16.5859 11ZM13.293 4.29291C15.0642 2.52167 17.9359 2.52167 19.7072 4.2929C21.4784 6.06414 21.4784 8.93588 19.7072 10.7071L12.1574 18.2569C12.1364 18.2779 12.1157 18.2986 12.0952 18.3191C11.6165 18.798 11.2849 19.1298 10.8985 19.3938C10.5566 19.6273 10.1871 19.8175 9.79829 19.9599C9.35884 20.121 8.89618 20.198 8.22816 20.3091C8.19962 20.3139 8.17071 20.3187 8.1414 20.3236L5.26923 20.8023C5.25973 20.8039 5.25015 20.8055 5.2405 20.8071C5.07988 20.8339 4.90018 20.8639 4.74411 20.8757C4.57393 20.8885 4.3032 20.893 4.01707 20.7703C3.66337 20.6186 3.38151 20.3367 3.2298 19.983C3.10708 19.6969 3.11156 19.4262 3.1244 19.256C3.13618 19.0999 3.16619 18.9202 3.19302 18.7596C3.19463 18.7499 3.19622 18.7403 3.19781 18.7309L3.6765 15.8587C3.68139 15.8294 3.6862 15.8004 3.69096 15.7719C3.80213 15.1039 3.87913 14.6412 4.04015 14.2018C4.1826 13.813 4.37278 13.4435 4.60632 13.1016C4.87033 12.7152 5.20204 12.3836 5.681 11.9049C5.70147 11.8844 5.72221 11.8637 5.74323 11.8426L13.293 4.29291Z" fill="currentColor"/></svg>
                                                                                        </button>
                                                                                </Tooltip>
                                                                        {/if}
                                                                {/if}

                                                                <Tooltip content={$i18n.t('Copy')} placement="bottom">
                                                                        <button
                                                                                aria-label={$i18n.t('Copy')}
                                                                                class="{isLastMessage || ($settings?.highContrastMode ?? false)
                                                                                        ? 'visible'
                                                                                        : 'invisible group-hover:visible'} p-1.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg dark:hover:text-white hover:text-black transition copy-response-button"
                                                                                on:click={() => {
                                                                                        copyToClipboard(message.content);
                                                                                }}
                                                                        >
                                                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" class="w-4 h-4"><path d="M12.7587 2H16.2413C17.0463 1.99999 17.7106 1.99998 18.2518 2.04419C18.8139 2.09012 19.3306 2.18868 19.816 2.43597C20.5686 2.81947 21.1805 3.43139 21.564 4.18404C21.8113 4.66937 21.9099 5.18608 21.9558 5.74817C22 6.28936 22 6.95372 22 7.75868V11.2413C22 12.0463 22 12.7106 21.9558 13.2518C21.9099 13.8139 21.8113 14.3306 21.564 14.816C21.1805 15.5686 20.5686 16.1805 19.816 16.564C19.3306 16.8113 18.8139 16.9099 18.2518 16.9558C17.8906 16.9853 17.4745 16.9951 16.9984 16.9984C16.9951 17.4745 16.9853 17.8906 16.9558 18.2518C16.9099 18.8139 16.8113 19.3306 16.564 19.816C16.1805 20.5686 15.5686 21.1805 14.816 21.564C14.3306 21.8113 13.8139 21.9099 13.2518 21.9558C12.7106 22 12.0463 22 11.2413 22H7.75868C6.95372 22 6.28936 22 5.74818 21.9558C5.18608 21.9099 4.66937 21.8113 4.18404 21.564C3.43139 21.1805 2.81947 20.5686 2.43597 19.816C2.18868 19.3306 2.09012 18.8139 2.04419 18.2518C1.99998 17.7106 1.99999 17.0463 2 16.2413V12.7587C1.99999 11.9537 1.99998 11.2894 2.04419 10.7482C2.09012 10.1861 2.18868 9.66937 2.43597 9.18404C2.81947 8.43139 3.43139 7.81947 4.18404 7.43598C4.66937 7.18868 5.18608 7.09012 5.74817 7.04419C6.10939 7.01468 6.52548 7.00487 7.00162 7.00162C7.00487 6.52548 7.01468 6.10939 7.04419 5.74817C7.09012 5.18608 7.18868 4.66937 7.43598 4.18404C7.81947 3.43139 8.43139 2.81947 9.18404 2.43597C9.66937 2.18868 10.1861 2.09012 10.7482 2.04419C11.2894 1.99998 11.9537 1.99999 12.7587 2ZM9.00176 7L11.2413 7C12.0463 6.99999 12.7106 6.99998 13.2518 7.04419C13.8139 7.09012 14.3306 7.18868 14.816 7.43598C15.5686 7.81947 16.1805 8.43139 16.564 9.18404C16.8113 9.66937 16.9099 10.1861 16.9558 10.7482C17 11.2894 17 11.9537 17 12.7587V14.9982C17.4455 14.9951 17.7954 14.9864 18.089 14.9624C18.5274 14.9266 18.7516 14.8617 18.908 14.782C19.2843 14.5903 19.5903 14.2843 19.782 13.908C19.8617 13.7516 19.9266 13.5274 19.9624 13.089C19.9992 12.6389 20 12.0566 20 11.2V7.8C20 6.94342 19.9992 6.36113 19.9624 5.91104C19.9266 5.47262 19.8617 5.24842 19.782 5.09202C19.5903 4.7157 19.2843 4.40973 18.908 4.21799C18.7516 4.1383 18.5274 4.07337 18.089 4.03755C17.6389 4.00078 17.0566 4 16.2 4H12.8C11.9434 4 11.3611 4.00078 10.911 4.03755C10.4726 4.07337 10.2484 4.1383 10.092 4.21799C9.7157 4.40973 9.40973 4.7157 9.21799 5.09202C9.1383 5.24842 9.07337 5.47262 9.03755 5.91104C9.01357 6.20463 9.00489 6.55447 9.00176 7ZM5.91104 9.03755C5.47262 9.07337 5.24842 9.1383 5.09202 9.21799C4.7157 9.40973 4.40973 9.7157 4.21799 10.092C4.1383 10.2484 4.07337 10.4726 4.03755 10.911C4.00078 11.3611 4 11.9434 4 12.8V16.2C4 17.0566 4.00078 17.6389 4.03755 18.089C4.07337 18.5274 4.1383 18.7516 4.21799 18.908C4.40973 19.2843 4.7157 19.5903 5.09202 19.782C5.24842 19.8617 5.47262 19.9266 5.91104 19.9624C6.36113 19.9992 6.94342 20 7.8 20H11.2C12.0566 20 12.6389 19.9992 13.089 19.9624C13.5274 19.9266 13.7516 19.8617 13.908 19.782C14.2843 19.5903 14.5903 19.2843 14.782 18.908C14.8617 18.7516 14.9266 18.5274 14.9624 18.089C14.9992 17.6389 15 17.0566 15 16.2V12.8C15 11.9434 14.9992 11.3611 14.9624 10.911C14.9266 10.4726 14.8617 10.2484 14.782 10.092C14.5903 9.7157 14.2843 9.40973 13.908 9.21799C13.7516 9.1383 13.5274 9.07337 13.089 9.03755C12.6389 9.00078 12.0566 9 11.2 9H7.8C6.94342 9 6.36113 9.00078 5.91104 9.03755Z" fill="currentColor"/></svg>
                                                                        </button>
                                                                </Tooltip>



                                                                {#if message.usage}
                                                                        <Tooltip
                                                                                content={message.usage
                                                                                        ? `<pre>${sanitizeResponseContent(
                                                                                                        JSON.stringify(message.usage, null, 2)
                                                                                                                .replace(/"([^(")"]+)":/g, '$1:')
                                                                                                                .slice(1, -1)
                                                                                                                .split('\n')
                                                                                                                .map((line) => line.slice(2))
                                                                                                                .map((line) => (line.endsWith(',') ? line.slice(0, -1) : line))
                                                                                                                .join('\n')
                                                                                                )}</pre>`
                                                                                        : ''}
                                                                                placement="bottom"
                                                                        >
                                                                                <button
                                                                                        aria-hidden="true"
                                                                                        class=" {isLastMessage || ($settings?.highContrastMode ?? false)
                                                                                                ? 'visible'
                                                                                                : 'invisible group-hover:visible'} p-1.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg dark:hover:text-white hover:text-black transition whitespace-pre-wrap"
                                                                                        on:click={() => {
                                                                                                console.log(message);
                                                                                        }}
                                                                                        id="info-{message.id}"
                                                                                >
                                                                                        <svg
                                                                                                aria-hidden="true"
                                                                                                xmlns="http://www.w3.org/2000/svg"
                                                                                                fill="none"
                                                                                                viewBox="0 0 24 24"
                                                                                                stroke-width="2.3"
                                                                                                stroke="currentColor"
                                                                                                class="w-4 h-4"
                                                                                        >
                                                                                                <path
                                                                                                        stroke-linecap="round"
                                                                                                        stroke-linejoin="round"
                                                                                                        d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z"
                                                                                                />
                                                                                        </svg>
                                                                                </button>
                                                                        </Tooltip>
                                                                {/if}

                                                                {#if !readOnly}


                                                                        {#if isLastMessage && ($user?.role === 'admin' || ($user?.permissions?.chat?.continue_response ?? true))}
                                                                                <Tooltip content={$i18n.t('Continue Response')} placement="bottom">
                                                                                        <button
                                                                                                aria-label={$i18n.t('Continue Response')}
                                                                                                type="button"
                                                                                                id="continue-response-button"
                                                                                                class="{isLastMessage || ($settings?.highContrastMode ?? false)
                                                                                                        ? 'visible'
                                                                                                        : 'invisible group-hover:visible'} p-1.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg dark:hover:text-white hover:text-black transition"
                                                                                                on:click={() => {
                                                                                                        continueResponse();
                                                                                                }}
                                                                                        >
                                                                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" class="w-4 h-4"><path d="M9.5 9.33165V14.6683C9.5 15.4595 10.3752 15.9373 11.0408 15.5095L15.1915 12.8412C15.8038 12.4475 15.8038 11.5524 15.1915 11.1588L11.0408 8.49047C10.3752 8.06265 9.5 8.54049 9.5 9.33165Z" fill="currentColor"/><path d="M12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2ZM4 12C4 7.58172 7.58172 4 12 4C16.4183 4 20 7.58172 20 12C20 16.4183 16.4183 20 12 20C7.58172 20 4 16.4183 4 12Z" fill="currentColor"/></svg>
                                                                                        </button>
                                                                                </Tooltip>
                                                                        {/if}

                                                                        {#if $user?.role === 'admin' || ($user?.permissions?.chat?.regenerate_response ?? true)}
                                                                                {#if $settings?.regenerateMenu ?? true}
                                                                                        <button
                                                                                                type="button"
                                                                                                class="hidden regenerate-response-button"
                                                                                                on:click={() => {
                                                                                                        showRateComment = false;
                                                                                                        regenerateResponse(message);

                                                                                                        (model?.actions ?? []).forEach((action) => {
                                                                                                                dispatch('action', {
                                                                                                                        id: action.id,
                                                                                                                        event: {
                                                                                                                                id: 'regenerate-response',
                                                                                                                                data: {
                                                                                                                                        messageId: message.id
                                                                                                                                }
                                                                                                                        }
                                                                                                                });
                                                                                                        });
                                                                                                }}
                                                                                        />

                                                                                        <RegenerateMenu
                                                                                                onRegenerate={(prompt = null) => {
                                                                                                        showRateComment = false;
                                                                                                        regenerateResponse(message, prompt);

                                                                                                        (model?.actions ?? []).forEach((action) => {
                                                                                                                dispatch('action', {
                                                                                                                        id: action.id,
                                                                                                                        event: {
                                                                                                                                id: 'regenerate-response',
                                                                                                                                data: {
                                                                                                                                        messageId: message.id
                                                                                                                                }
                                                                                                                        }
                                                                                                                });
                                                                                                        });
                                                                                                }}
                                                                                        >
                                                                                                <Tooltip content={$i18n.t('Regenerate')} placement="bottom">
                                                                                                        <div
                                                                                                                aria-label={$i18n.t('Regenerate')}
                                                                                                                class="{isLastMessage
                                                                                                                        ? 'visible'
                                                                                                                        : 'invisible group-hover:visible'} p-1.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg dark:hover:text-white hover:text-black transition"
                                                                                                        >
                                                                                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" class="w-4 h-4"><path d="M3.06956 10.8763C3.6233 6.43564 7.40965 3 12 3C14.2823 3 16.4028 3.85067 18.0118 5.25439V4C18.0118 3.44772 18.4595 3 19.0118 3C19.5641 3 20.0118 3.44772 20.0118 4V8C20.0118 8.55228 19.5641 9 19.0118 9H15C14.4477 9 14 8.55228 14 8C14 7.44772 14.4477 7 15 7H16.9571C15.6756 5.76379 13.9101 5 12 5C8.43107 5 5.48465 7.67174 5.05419 11.1237C4.98585 11.6718 4.48617 12.0607 3.93813 11.9923C3.39009 11.924 3.00122 11.4243 3.06956 10.8763ZM20.0618 12.0077C20.6099 12.076 20.9987 12.5757 20.9304 13.1237C20.3767 17.5644 16.5903 21 12 21C9.72321 21 7.6076 20.1535 5.99998 18.7559V20C5.99998 20.5523 5.55226 21 4.99998 21C4.44769 21 3.99998 20.5523 3.99998 20V16C3.99998 15.4477 4.44769 15 4.99998 15H8.99998C9.55226 15 9.99998 15.4477 9.99998 16C9.99998 16.5523 9.55226 17 8.99998 17H7.04283C8.32432 18.2362 10.0899 19 12 19C15.5689 19 18.5153 16.3283 18.9458 12.8763C19.0141 12.3282 19.5138 11.9393 20.0618 12.0077Z" fill="currentColor"/></svg>
                                                                                                        </div>
                                                                                                </Tooltip>
                                                                                        </RegenerateMenu>
                                                                                {:else}
                                                                                        <Tooltip content={$i18n.t('Regenerate')} placement="bottom">
                                                                                                <button
                                                                                                        type="button"
                                                                                                        aria-label={$i18n.t('Regenerate')}
                                                                                                        class="{isLastMessage
                                                                                                                ? 'visible'
                                                                                                                : 'invisible group-hover:visible'} p-1.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg dark:hover:text-white hover:text-black transition regenerate-response-button"
                                                                                                        on:click={() => {
                                                                                                                showRateComment = false;
                                                                                                                regenerateResponse(message);

                                                                                                                (model?.actions ?? []).forEach((action) => {
                                                                                                                        dispatch('action', {
                                                                                                                                id: action.id,
                                                                                                                                event: {
                                                                                                                                        id: 'regenerate-response',
                                                                                                                                        data: {
                                                                                                                                                messageId: message.id
                                                                                                                                        }
                                                                                                                                }
                                                                                                                        });
                                                                                                                });
                                                                                                        }}
                                                                                                >
                                                                                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" class="w-4 h-4"><path d="M3.06956 10.8763C3.6233 6.43564 7.40965 3 12 3C14.2823 3 16.4028 3.85067 18.0118 5.25439V4C18.0118 3.44772 18.4595 3 19.0118 3C19.5641 3 20.0118 3.44772 20.0118 4V8C20.0118 8.55228 19.5641 9 19.0118 9H15C14.4477 9 14 8.55228 14 8C14 7.44772 14.4477 7 15 7H16.9571C15.6756 5.76379 13.9101 5 12 5C8.43107 5 5.48465 7.67174 5.05419 11.1237C4.98585 11.6718 4.48617 12.0607 3.93813 11.9923C3.39009 11.924 3.00122 11.4243 3.06956 10.8763ZM20.0618 12.0077C20.6099 12.076 20.9987 12.5757 20.9304 13.1237C20.3767 17.5644 16.5903 21 12 21C9.72321 21 7.6076 20.1535 5.99998 18.7559V20C5.99998 20.5523 5.55226 21 4.99998 21C4.44769 21 3.99998 20.5523 3.99998 20V16C3.99998 15.4477 4.44769 15 4.99998 15H8.99998C9.55226 15 9.99998 15.4477 9.99998 16C9.99998 16.5523 9.55226 17 8.99998 17H7.04283C8.32432 18.2362 10.0899 19 12 19C15.5689 19 18.5153 16.3283 18.9458 12.8763C19.0141 12.3282 19.5138 11.9393 20.0618 12.0077Z" fill="currentColor"/></svg>
                                                                                                </button>
                                                                                        </Tooltip>
                                                                                {/if}
                                                                        {/if}

                                                                        {#if $user?.role === 'admin' || ($user?.permissions?.chat?.delete_message ?? true)}
                                                                                {#if siblings.length > 1}
                                                                                        <Tooltip content={$i18n.t('Delete')} placement="bottom">
                                                                                                <button
                                                                                                        type="button"
                                                                                                        aria-label={$i18n.t('Delete')}
                                                                                                        id="delete-response-button"
                                                                                                        class="{isLastMessage || ($settings?.highContrastMode ?? false)
                                                                                                                ? 'visible'
                                                                                                                : 'invisible group-hover:visible'} p-1.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg dark:hover:text-white hover:text-black transition"
                                                                                                        on:click={(e) => {
                                                                                                                if (e.shiftKey) {
                                                                                                                        deleteMessageHandler();
                                                                                                                } else {
                                                                                                                        showDeleteConfirm = true;
                                                                                                                }
                                                                                                        }}
                                                                                                >
                                                                                                        <svg
                                                                                                                xmlns="http://www.w3.org/2000/svg"
                                                                                                                fill="none"
                                                                                                                viewBox="0 0 24 24"
                                                                                                                stroke-width="2"
                                                                                                                stroke="currentColor"
                                                                                                                aria-hidden="true"
                                                                                                                class="w-4 h-4"
                                                                                                        >
                                                                                                                <path
                                                                                                                        stroke-linecap="round"
                                                                                                                        stroke-linejoin="round"
                                                                                                                        d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                                                                                                                />
                                                                                                        </svg>
                                                                                                </button>
                                                                                        </Tooltip>
                                                                                {/if}
                                                                        {/if}

                                                                        {#each model?.actions ?? [] as action}
                                                                                <Tooltip content={action.name} placement="bottom">
                                                                                        <button
                                                                                                type="button"
                                                                                                aria-label={action.name}
                                                                                                class="{isLastMessage || ($settings?.highContrastMode ?? false)
                                                                                                        ? 'visible'
                                                                                                        : 'invisible group-hover:visible'} p-1.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg dark:hover:text-white hover:text-black transition"
                                                                                                on:click={() => {
                                                                                                        actionMessage(action.id, message);
                                                                                                }}
                                                                                        >
                                                                                                {#if action?.icon}
                                                                                                        <div class="size-4">
                                                                                                                <img
                                                                                                                        src={action.icon}
                                                                                                                        class="w-4 h-4 {action.icon.includes('data:image/svg')
                                                                                                                                ? 'dark:invert-[80%]'
                                                                                                                                : ''}"
                                                                                                                        style="fill: currentColor;"
                                                                                                                        alt={action.name}
                                                                                                                        draggable="false"
                                                                                                                />
                                                                                                        </div>
                                                                                                {:else}
                                                                                                        <Sparkles strokeWidth="2.1" className="size-4" />
                                                                                                {/if}
                                                                                        </button>
                                                                                </Tooltip>
                                                                        {/each}
                                                                {/if}
                                                        {/if}
                                                {/if}
                                        </div>

                                        {#if message.done && showRateComment}
                                                <RateComment
                                                        bind:message
                                                        bind:show={showRateComment}
                                                        on:save={async (e) => {
                                                                await feedbackHandler(null, {
                                                                        ...e.detail
                                                                });
                                                        }}
                                                />
                                        {/if}

                                        {#if (isLastMessage || ($settings?.keepFollowUpPrompts ?? false)) && message.done && !readOnly && (message?.followUps ?? []).length > 0}
                                                <div class="mt-2.5" in:fade={{ duration: 100 }}>
                                                        <FollowUps
                                                                followUps={message?.followUps}
                                                                onClick={(prompt) => {
                                                                        if ($settings?.insertFollowUpPrompt ?? false) {
                                                                                // Insert the follow-up prompt into the input box
                                                                                setInputText(prompt);
                                                                        } else {
                                                                                // Submit the follow-up prompt directly
                                                                                submitMessage(message?.id, prompt);
                                                                        }
                                                                }}
                                                        />
                                                </div>
                                        {/if}
                                {/if}
                        </div>
                </div>
        </div>
{/key}

<style>
        .buttons::-webkit-scrollbar {
                display: none; /* for Chrome, Safari and Opera */
        }

        .buttons {
                -ms-overflow-style: none; /* IE and Edge */
                scrollbar-width: none; /* Firefox */
        }
</style>
