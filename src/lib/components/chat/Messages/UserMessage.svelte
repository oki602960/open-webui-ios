<script lang="ts">
        import dayjs from 'dayjs';
        import { toast } from 'svelte-sonner';
        import { tick, getContext, onMount } from 'svelte';

        import { models, settings } from '$lib/stores';
        import { user as _user } from '$lib/stores';
        import { copyToClipboard as _copyToClipboard, formatDate } from '$lib/utils';
        import { WEBUI_API_BASE_URL, WEBUI_BASE_URL } from '$lib/constants';
        import equal from 'fast-deep-equal';

        import Name from './Name.svelte';
        import Tooltip from '$lib/components/common/Tooltip.svelte';
        import FileItem from '$lib/components/common/FileItem.svelte';
        import Markdown from './Markdown.svelte';
        import Image from '$lib/components/common/Image.svelte';
        import DeleteConfirmDialog from '$lib/components/common/ConfirmDialog.svelte';

        import localizedFormat from 'dayjs/plugin/localizedFormat';

        const i18n = getContext('i18n');
        dayjs.extend(localizedFormat);

        export let user;

        export let chatId;
        export let history;
        export let messageId;

        export let siblings;

        export let gotoMessage: Function;
        export let showPreviousMessage: Function;
        export let showNextMessage: Function;

        export let editMessage: Function;
        export let deleteMessage: Function;

        export let isFirstMessage: boolean;
        export let readOnly: boolean;
        export let editCodeBlock = true;
        export let topPadding = false;

        let showDeleteConfirm = false;

        let messageIndexEdit = false;

        let edit = false;
        let editedContent = '';
        let editedFiles = [];

        let messageEditTextAreaElement: HTMLTextAreaElement;
        let editScrollContainer: HTMLDivElement;

        let message = structuredClone(history.messages[messageId]);
        $: if (history.messages) {
                const source = history.messages[messageId];
                if (source) {
                        if (message.content !== source.content) {
                                message = structuredClone(source);
                        } else if (!equal(message, source)) {
                                message = structuredClone(source);
                        }
                }
        }

        const copyToClipboard = async (text) => {
                const res = await _copyToClipboard(text);
                if (res) {
                        toast.success($i18n.t('Copying to clipboard was successful!'));
                }
        };

        const editMessageHandler = async () => {
                edit = true;
                editedContent = message?.content ?? '';
                editedFiles = message.files;

                await tick();

                if (messageEditTextAreaElement) {
                        const messagesContainer = document.getElementById('messages-container');
                        const savedScrollTop = messagesContainer?.scrollTop;

                        messageEditTextAreaElement.style.height = '';
                        messageEditTextAreaElement.style.height = `${messageEditTextAreaElement.scrollHeight}px`;

                        if (messagesContainer) messagesContainer.scrollTop = savedScrollTop;
                        messageEditTextAreaElement?.focus({ preventScroll: true });
                }
        };

        const editMessageConfirmHandler = async (submit = true) => {
                if (!editedContent && (editedFiles ?? []).length === 0) {
                        toast.error($i18n.t('Please enter a message or attach a file.'));
                        return;
                }

                editMessage(message.id, { content: editedContent, files: editedFiles }, submit);

                edit = false;
                editedContent = '';
                editedFiles = [];
        };

        const cancelEditMessage = () => {
                edit = false;
                editedContent = '';
                editedFiles = [];
        };

        const deleteMessageHandler = async () => {
                deleteMessage(message.id);
        };

        onMount(() => {
                // console.log('UserMessage mounted');
        });
</script>

<DeleteConfirmDialog
        bind:show={showDeleteConfirm}
        title={$i18n.t('Delete message?')}
        on:confirm={() => {
                deleteMessageHandler();
        }}
/>

<div
        class=" flex w-full user-message group"
        dir={$settings.chatDirection}
        id="message-{message.id}"
        style="scroll-margin-top: 3rem;"
>

        <div class="flex-auto w-0 max-w-full pl-0 md:pl-1">
                {#if !($settings?.chatBubble ?? true)}
                        <div>
                                <Name>
                                        {#if message.user}
                                                {$i18n.t('You')}
                                                <span class=" text-gray-500 text-sm font-medium">{message?.user ?? ''}</span>
                                        {:else if $settings.showUsername || $_user?.name !== user?.name}
                                                {user?.name ?? $i18n.t('You')}
                                        {:else}
                                                {$i18n.t('You')}
                                        {/if}

                                        {#if message.timestamp}
                                                <div
                                                        class="self-center text-xs font-medium first-letter:capitalize ml-0.5 translate-y-[1px] {($settings?.highContrastMode ??
                                                        false)
                                                                ? 'dark:text-gray-900 text-gray-100'
                                                                : 'invisible group-hover:visible transition'}"
                                                >
                                                        <Tooltip content={dayjs(message.timestamp * 1000).format('LLLL')}>
                                                                <!-- $i18n.t('Today at {{LOCALIZED_TIME}}') -->
                                                                <!-- $i18n.t('Yesterday at {{LOCALIZED_TIME}}') -->
                                                                <!-- $i18n.t('{{LOCALIZED_DATE}} at {{LOCALIZED_TIME}}') -->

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
                        </div>
                {:else if message.timestamp}
                        <div class="flex justify-end pr-2 text-xs">
                                <div
                                        class="text-[0.65rem] font-medium first-letter:capitalize mb-0.5 {($settings?.highContrastMode ??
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
                        </div>
                {/if}

                <div class="chat-{message.role} w-full min-w-full markdown-prose text-black font-medium dark:text-white">
                        {#if edit !== true}
                                {#if message.files}
                                        <div
                                                class="mb-1 w-full flex flex-col justify-end overflow-x-auto gap-1 flex-wrap"
                                                dir={$settings?.chatDirection ?? 'auto'}
                                        >
                                                {#each message.files as file}
                                                        {@const fileUrl =
                                                                file.url?.startsWith('data') || file.url?.startsWith('http')
                                                                        ? file.url
                                                                        : `${WEBUI_API_BASE_URL}/files/${file.url}${file?.content_type ? '/content' : ''}`}
                                                        <div class={($settings?.chatBubble ?? true) ? 'self-end' : ''}>
                                                                {#if file.type === 'image' || (file?.content_type ?? '').startsWith('image/')}
                                                                        <Image src={fileUrl} imageClassName=" max-h-96 rounded-lg" />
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
                        {/if}

                        {#if edit === true}
                                <div class=" w-full bg-gray-50 dark:bg-gray-800 rounded-3xl px-5 py-3 mb-2">
                                        {#if (editedFiles ?? []).length > 0}
                                                <div class="flex items-center flex-wrap gap-2 -mx-2 mb-1">
                                                        {#each editedFiles as file, fileIdx}
                                                                {#if file.type === 'image' || (file?.content_type ?? '').startsWith('image/')}
                                                                        {@const fileUrl =
                                                                                file.url?.startsWith('data') || file.url?.startsWith('http')
                                                                                        ? file.url
                                                                                        : `${WEBUI_API_BASE_URL}/files/${file.url}${file?.content_type ? '/content' : ''}`}
                                                                        <div class=" relative group">
                                                                                <div class="relative flex items-center">
                                                                                        <Image
                                                                                                src={fileUrl}
                                                                                                alt="input"
                                                                                                imageClassName=" size-14 rounded-xl object-cover"
                                                                                        />
                                                                                </div>
                                                                                <div class=" absolute -top-1 -right-1">
                                                                                        <button
                                                                                                class=" bg-white text-black border border-white rounded-full {($settings?.highContrastMode ??
                                                                                                false)
                                                                                                        ? ''
                                                                                                        : 'group-hover:visible invisible transition'}"
                                                                                                type="button"
                                                                                                on:click={() => {
                                                                                                        editedFiles.splice(fileIdx, 1);

                                                                                                        editedFiles = editedFiles;
                                                                                                }}
                                                                                        >
                                                                                                <svg
                                                                                                        xmlns="http://www.w3.org/2000/svg"
                                                                                                        viewBox="0 0 20 20"
                                                                                                        fill="currentColor"
                                                                                                        class="size-4"
                                                                                                >
                                                                                                        <path
                                                                                                                d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z"
                                                                                                        />
                                                                                                </svg>
                                                                                        </button>
                                                                                </div>
                                                                        </div>
                                                                {:else}
                                                                        <FileItem
                                                                                item={file}
                                                                                name={file.name}
                                                                                type={file.type}
                                                                                size={file?.size}
                                                                                loading={file.status === 'uploading'}
                                                                                dismissible={true}
                                                                                edit={true}
                                                                                on:dismiss={async () => {
                                                                                        editedFiles.splice(fileIdx, 1);

                                                                                        editedFiles = editedFiles;
                                                                                }}
                                                                                on:click={() => {
                                                                                        console.log(file);
                                                                                }}
                                                                        />
                                                                {/if}
                                                        {/each}
                                                </div>
                                        {/if}

                                        <div class="max-h-96 overflow-auto" bind:this={editScrollContainer}>
                                                <textarea
                                                        id="message-edit-{message.id}"
                                                        bind:this={messageEditTextAreaElement}
                                                        class=" bg-transparent outline-hidden w-full resize-none"
                                                        bind:value={editedContent}
                                                        on:input={(e) => {
                                                                const messagesContainer = document.getElementById('messages-container');
                                                                const savedScrollTop = messagesContainer?.scrollTop;
                                                                const savedInnerScroll = editScrollContainer?.scrollTop;

                                                                e.target.style.height = '';
                                                                e.target.style.height = `${e.target.scrollHeight}px`;

                                                                if (messagesContainer) messagesContainer.scrollTop = savedScrollTop;
                                                                if (editScrollContainer) editScrollContainer.scrollTop = savedInnerScroll;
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
                                        </div>

                                        <div class=" mt-2 mb-1 flex justify-between text-sm font-medium">
                                                <div>
                                                        <button
                                                                id="save-edit-message-button"
                                                                class="px-3.5 py-1.5 bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700 border border-gray-100 dark:border-gray-700 text-gray-700 dark:text-gray-200 transition rounded-3xl"
                                                                on:click={() => {
                                                                        editMessageConfirmHandler(false);
                                                                }}
                                                        >
                                                                {$i18n.t('Save')}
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
                                                                {$i18n.t('Send')}
                                                        </button>
                                                </div>
                                        </div>
                                </div>
                        {:else if message.content !== ''}
                                <div class="w-full">
                                        <div class="flex {($settings?.chatBubble ?? true) ? 'justify-end pb-1' : 'w-full'}">
                                                <div
                                                        class="rounded-3xl {($settings?.chatBubble ?? true)
                                                                ? `max-w-[90%] px-4 py-1.5  bg-[#f3f2f3] dark:bg-[#f3f2f3] ${
                                                                                message.files ? 'rounded-tr-lg' : ''
                                                                        }`
                                                                : ' w-full'}"
                                                >
                                                        {#if message.content}
                                                                {#if $settings?.renderMarkdownInUserMessages ?? true}
                                                                        <Markdown
                                                                                id={`${chatId}-${message.id}`}
                                                                                content={message.content}
                                                                                {editCodeBlock}
                                                                                {topPadding}
                                                                        />
                                                                {:else}
                                                                        <div class="whitespace-pre-wrap font-medium text-black dark:text-white" dir={$settings?.chatDirection ?? 'auto'}>
                                                                                {message.content}
                                                                        </div>
                                                                {/if}
                                                        {/if}
                                                </div>
                                        </div>
                                </div>
                        {/if}

                        {#if edit !== true}
                                <div
                                        class=" flex {($settings?.chatBubble ?? true)
                                                ? 'justify-end'
                                                : ''}  text-gray-600 dark:text-gray-500"
                                >
                                        {#if !($settings?.chatBubble ?? true)}
                                                {#if siblings.length > 1}
                                                        <div class="flex self-center" dir="ltr">
                                                                <button
                                                                        class="self-center p-1 hover:bg-black/5 dark:hover:bg-white/5 dark:hover:text-white hover:text-black rounded-md transition"
                                                                        on:click={() => {
                                                                                showPreviousMessage(message);
                                                                        }}
                                                                >
                                                                        <svg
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
                                                                >
                                                                        <svg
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
                                                                                        d="m8.25 4.5 7.5 7.5-7.5 7.5"
                                                                                />
                                                                        </svg>
                                                                </button>
                                                        </div>
                                                {/if}
                                        {/if}
                                        {#if !readOnly}
                                                <Tooltip content={$i18n.t('Edit')} placement="bottom">
                                                        <button
                                                                class="{($settings?.highContrastMode ?? false)
                                                                        ? ''
                                                                        : 'invisible group-hover:visible'} p-1.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg dark:hover:text-white hover:text-black transition edit-user-message-button"
                                                                on:click={() => {
                                                                        editMessageHandler();
                                                                }}
                                                        >
                                                                <svg
                                                                        xmlns="http://www.w3.org/2000/svg"
                                                                        viewBox="0 0 24 24"
                                                                        fill="currentColor"
                                                                        class="w-4 h-4"
                                                                >
                                                                        <path
                                                                                d="M18.293 5.70712C17.3028 4.71693 15.6974 4.71693 14.7072 5.70712L14.4143 6.00001L18.0001 9.5858L18.293 9.2929C19.2832 8.30272 19.2832 6.69731 18.293 5.70712ZM16.5859 11L13.0001 7.41422L7.15744 13.2569C6.59313 13.8212 6.40354 14.0164 6.25776 14.2298C6.11763 14.4349 6.00352 14.6566 5.91806 14.8899C5.82914 15.1325 5.78049 15.4003 5.64929 16.1875L5.21663 18.7835L7.8126 18.3508C8.5998 18.2196 8.86755 18.1709 9.1102 18.082C9.34345 17.9966 9.56519 17.8825 9.77031 17.7423C9.9837 17.5965 10.1789 17.407 10.7432 16.8426L16.5859 11ZM13.293 4.29291C15.0642 2.52167 17.9359 2.52167 19.7072 4.2929C21.4784 6.06414 21.4784 8.93588 19.7072 10.7071L12.1574 18.2569C12.1364 18.2779 12.1157 18.2986 12.0952 18.3191C11.6165 18.798 11.2849 19.1298 10.8985 19.3938C10.5566 19.6273 10.1871 19.8175 9.79829 19.9599C9.35884 20.121 8.89618 20.198 8.22816 20.3091C8.19962 20.3139 8.17071 20.3187 8.1414 20.3236L5.26923 20.8023C5.25973 20.8039 5.25015 20.8055 5.2405 20.8071C5.07988 20.8339 4.90018 20.8639 4.74411 20.8757C4.57393 20.8885 4.3032 20.893 4.01707 20.7703C3.66337 20.6186 3.38151 20.3367 3.2298 19.983C3.10708 19.6969 3.11156 19.4262 3.1244 19.256C3.13618 19.0999 3.16619 18.9202 3.19302 18.7596C3.19463 18.7499 3.19622 18.7403 3.19781 18.7309L3.6765 15.8587C3.68139 15.8294 3.6862 15.8004 3.69096 15.7719C3.80213 15.1039 3.87913 14.6412 4.04015 14.2018C4.1826 13.813 4.37278 13.4435 4.60632 13.1016C4.87033 12.7152 5.20204 12.3836 5.681 11.9049C5.70147 11.8844 5.72221 11.8637 5.74323 11.8426L13.293 4.29291Z"
                                                                        />
                                                                </svg>
                                                        </button>
                                                </Tooltip>
                                        {/if}

                                        {#if message?.content}
                                                <Tooltip content={$i18n.t('Copy')} placement="bottom">
                                                        <button
                                                                class="{($settings?.highContrastMode ?? false)
                                                                        ? ''
                                                                        : 'invisible group-hover:visible'} p-1.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg dark:hover:text-white hover:text-black transition"
                                                                on:click={() => {
                                                                        copyToClipboard(message.content);
                                                                }}
                                                        >
                                                                <svg
                                                                        xmlns="http://www.w3.org/2000/svg"
                                                                        viewBox="0 0 24 24"
                                                                        fill="currentColor"
                                                                        class="w-4 h-4"
                                                                >
                                                                        <path
                                                                                d="M12.7587 2H16.2413C17.0463 1.99999 17.7106 1.99998 18.2518 2.04419C18.8139 2.09012 19.3306 2.18868 19.816 2.43597C20.5686 2.81947 21.1805 3.43139 21.564 4.18404C21.8113 4.66937 21.9099 5.18608 21.9558 5.74817C22 6.28936 22 6.95372 22 7.75868V11.2413C22 12.0463 22 12.7106 21.9558 13.2518C21.9099 13.8139 21.8113 14.3306 21.564 14.816C21.1805 15.5686 20.5686 16.1805 19.816 16.564C19.3306 16.8113 18.8139 16.9099 18.2518 16.9558C17.8906 16.9853 17.4745 16.9951 16.9984 16.9984C16.9951 17.4745 16.9853 17.8906 16.9558 18.2518C16.9099 18.8139 16.8113 19.3306 16.564 19.816C16.1805 20.5686 15.5686 21.1805 14.816 21.564C14.3306 21.8113 13.8139 21.9099 13.2518 21.9558C12.7106 22 12.0463 22 11.2413 22H7.75868C6.95372 22 6.28936 22 5.74818 21.9558C5.18608 21.9099 4.66937 21.8113 4.18404 21.564C3.43139 21.1805 2.81947 20.5686 2.43597 19.816C2.18868 19.3306 2.09012 18.8139 2.04419 18.2518C1.99998 17.7106 1.99999 17.0463 2 16.2413V12.7587C1.99999 11.9537 1.99998 11.2894 2.04419 10.7482C2.09012 10.1861 2.18868 9.66937 2.43597 9.18404C2.81947 8.43139 3.43139 7.81947 4.18404 7.43598C4.66937 7.18868 5.18608 7.09012 5.74817 7.04419C6.10939 7.01468 6.52548 7.00487 7.00162 7.00162C7.00487 6.52548 7.01468 6.10939 7.04419 5.74817C7.09012 5.18608 7.18868 4.66937 7.43598 4.18404C7.81947 3.43139 8.43139 2.81947 9.18404 2.43597C9.66937 2.18868 10.1861 2.09012 10.7482 2.04419C11.2894 1.99998 11.9537 1.99999 12.7587 2ZM9.00176 7L11.2413 7C12.0463 6.99999 12.7106 6.99998 13.2518 7.04419C13.8139 7.09012 14.3306 7.18868 14.816 7.43598C15.5686 7.81947 16.1805 8.43139 16.564 9.18404C16.8113 9.66937 16.9099 10.1861 16.9558 10.7482C17 11.2894 17 11.9537 17 12.7587V14.9982C17.4455 14.9951 17.7954 14.9864 18.089 14.9624C18.5274 14.9266 18.7516 14.8617 18.908 14.782C19.2843 14.5903 19.5903 14.2843 19.782 13.908C19.8617 13.7516 19.9266 13.5274 19.9624 13.089C19.9992 12.6389 20 12.0566 20 11.2V7.8C20 6.94342 19.9992 6.36113 19.9624 5.91104C19.9266 5.47262 19.8617 5.24842 19.782 5.09202C19.5903 4.7157 19.2843 4.40973 18.908 4.21799C18.7516 4.1383 18.5274 4.07337 18.089 4.03755C17.6389 4.00078 17.0566 4 16.2 4H12.8C11.9434 4 11.3611 4.00078 10.911 4.03755C10.4726 4.07337 10.2484 4.1383 10.092 4.21799C9.7157 4.40973 9.40973 4.7157 9.21799 5.09202C9.1383 5.24842 9.07337 5.47262 9.03755 5.91104C9.01357 6.20463 9.00489 6.55447 9.00176 7ZM5.91104 9.03755C5.47262 9.07337 5.24842 9.1383 5.09202 9.21799C4.7157 9.40973 4.40973 9.7157 4.21799 10.092C4.1383 10.2484 4.07337 10.4726 4.03755 10.911C4.00078 11.3611 4 11.9434 4 12.8V16.2C4 17.0566 4.00078 17.6389 4.03755 18.089C4.07337 18.5274 4.1383 18.7516 4.21799 18.908C4.40973 19.2843 4.7157 19.5903 5.09202 19.782C5.24842 19.8617 5.47262 19.9266 5.91104 19.9624C6.36113 19.9992 6.94342 20 7.8 20H11.2C12.0566 20 12.6389 19.9992 13.089 19.9624C13.5274 19.9266 13.7516 19.8617 13.908 19.782C14.2843 19.5903 14.5903 19.2843 14.782 18.908C14.8617 18.7516 14.9266 18.5274 14.9624 18.089C14.9992 17.6389 15 17.0566 15 16.2V12.8C15 11.9434 14.9992 11.3611 14.9624 10.911C14.9266 10.4726 14.8617 10.2484 14.782 10.092C14.5903 9.7157 14.2843 9.40973 13.908 9.21799C13.7516 9.1383 13.5274 9.07337 13.089 9.03755C12.6389 9.00078 12.0566 9 11.2 9H7.8C6.94342 9 6.36113 9.00078 5.91104 9.03755Z"
                                                                        />
                                                                </svg>
                                                        </button>
                                                </Tooltip>
                                        {/if}

                                        {#if $_user?.role === 'admin' || ($_user?.permissions?.chat?.delete_message ?? false)}
                                                {#if !readOnly && (!isFirstMessage || siblings.length > 1)}
                                                        <Tooltip content={$i18n.t('Delete')} placement="bottom">
                                                                <button
                                                                        class="{($settings?.highContrastMode ?? false)
                                                                                ? ''
                                                                                : 'invisible group-hover:visible'} p-1 rounded-sm dark:hover:text-white hover:text-black transition"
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

                                        {#if $settings?.chatBubble ?? true}
                                                {#if siblings.length > 1}
                                                        <div class="flex self-center" dir="ltr">
                                                                <button
                                                                        class="self-center p-1 hover:bg-black/5 dark:hover:bg-white/5 dark:hover:text-white hover:text-black rounded-md transition"
                                                                        on:click={() => {
                                                                                showPreviousMessage(message);
                                                                        }}
                                                                >
                                                                        <svg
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
                                                                >
                                                                        <svg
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
                                                                                        d="m8.25 4.5 7.5 7.5-7.5 7.5"
                                                                                />
                                                                        </svg>
                                                                </button>
                                                        </div>
                                                {/if}
                                        {/if}
                                </div>
                        {/if}
                </div>
        </div>
</div>
