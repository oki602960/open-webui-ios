<script lang="ts">
        import { onMount, createEventDispatcher, tick } from 'svelte';
        import { fly } from 'svelte/transition';
        import AddFilesPlaceholder from '../AddFilesPlaceholder.svelte';

        const dispatch = createEventDispatcher();

        export let submitPrompt: Function = () => {};
        export let stopResponse: Function = () => {};
        export let files = [];
        export let fileUploadEnabled = true;
        export let prompt = '';
        export let messages = [];
        export let history = null;
        export let taskIds = null;
        export let generating = false;
        export let placeholder = 'Zapytaj o cokolwiek';

        let drawerOpen = false;
        let dropdownOpen = false;
        let inputShellElement: HTMLDivElement;
        let textareaEl: HTMLTextAreaElement;
        let cameraInputEl: HTMLInputElement;
        let photosInputEl: HTMLInputElement;
        let filesInputEl: HTMLInputElement;
        let dragged = false;
        let isStopping = false;
        let isFocused = false;
        let isMultiline = false;
        let isMobile = false;

        $: lastMessage = history?.currentId ? history?.messages?.[history.currentId] : messages?.at?.(-1);
        $: responsePending =
                generating ||
                (Array.isArray(taskIds) && taskIds.length > 0) ||
                (lastMessage?.role === 'assistant' && lastMessage?.done !== true);

        const uploadFile = (file: File) => {
                files = [...files, { type: 'doc', name: file.name, upload_status: true }];
        };

        const resetHeight = () => {
                if (!textareaEl) return;
                textareaEl.style.overflow = 'hidden';
                textareaEl.style.height = 'auto';
                isMultiline = false;
        };

        const handleSubmit = () => {
                if (responsePending || isStopping) return;
                if (prompt.trim()) {
                        if (submitPrompt) submitPrompt(prompt, null);
                        dispatch('submit', prompt);
                        prompt = '';
                        resetHeight();
                }
        };

        const handleStopResponse = async () => {
                if (isStopping) return;
                isStopping = true;
                try {
                        await stopResponse();
                } finally {
                        isStopping = false;
                }
        };

        const updateChatInputHeight = () => {
                if (typeof window === 'undefined' || !inputShellElement) return;
                document.documentElement.style.setProperty(
                        '--chat-input-height',
                        `${Math.ceil(inputShellElement.offsetHeight)}px`
                );
        };

        // Below this height the visual-viewport delta is treated as noise (iOS
        // rubber-band scroll, address bar / home indicator transitions) rather than a
        // real on-screen keyboard. This keeps the fixed input anchored to the safe
        // area at rest and only lifts it when the keyboard actually opens.
        const KEYBOARD_MIN_INSET = 120;

        const updateKeyboardInset = () => {
                if (typeof window === 'undefined') return;
                const vv = window.visualViewport;
                const raw = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
                const inset = raw >= KEYBOARD_MIN_INSET ? Math.round(raw) : 0;
                document.documentElement.style.setProperty('--chat-keyboard-inset', `${inset}px`);
                // On iOS, Safari scrolls the window upward when a text input is focused,
                // pushing the header off-screen. Reset the scroll only while the keyboard
                // is actually open (inset > 0) — guarding against dismiss animation where
                // offsetTop briefly stays > 0 but inset already dropped to 0, which would
                // interrupt the natural close animation and cause a visual jump.
                if (vv && vv.offsetTop > 0 && inset > 0 && document.documentElement.classList.contains('ios')) {
                        window.scrollTo(0, 0);
                }
                updateChatInputHeight();
        };

        const handleKeyDown = (e: KeyboardEvent) => {
                if (e.key === 'Enter' && !e.shiftKey && window.innerWidth >= 768) {
                        e.preventDefault();
                        handleSubmit();
                }
        };

        const handlePaste = (e: ClipboardEvent) => {
                const text = e.clipboardData?.getData('text');
                if (text === undefined) return;
                e.preventDefault();
                const trimmed = text.trim();
                const el = e.currentTarget as HTMLTextAreaElement;
                const start = el.selectionStart ?? 0;
                const end = el.selectionEnd ?? 0;
                prompt = prompt.slice(0, start) + trimmed + prompt.slice(end);
                requestAnimationFrame(() => {
                        el.selectionStart = el.selectionEnd = start + trimmed.length;
                        adjustHeight();
                });
        };

        let _rafId: number;
        const adjustHeight = async () => {
                if (!textareaEl) return;
                cancelAnimationFrame(_rafId);
                const nextMultiline = prompt.includes('\n');
                if (nextMultiline !== isMultiline) {
                        isMultiline = nextMultiline;
                        await tick();
                }
                textareaEl.style.transition = 'none';
                textareaEl.style.overflow = 'hidden';
                textareaEl.style.height = 'auto';
                const scrollH = textareaEl.scrollHeight;
                const next = Math.min(scrollH, 240);
                textareaEl.style.height = `${next}px`;
                textareaEl.style.overflow = scrollH > 240 ? 'auto' : 'hidden';
                isMultiline = scrollH > 44 || nextMultiline;
        };

        $: if (prompt !== undefined) {
                _rafId = requestAnimationFrame(adjustHeight);
        }

        const handlePick = (kind: 'camera' | 'photos' | 'files') => {
                drawerOpen = false;
                dropdownOpen = false;
                if (kind === 'camera') { cameraInputEl?.click(); return; }
                if (kind === 'photos') { photosInputEl?.click(); return; }
                filesInputEl?.click();
        };

        const handleFilesChange = (e: Event) => {
                const input = e.currentTarget as HTMLInputElement;
                const fileList = input.files;
                if (fileList && fileList.length > 0) Array.from(fileList).forEach(uploadFile);
                input.value = '';
        };

        const handleClickOutside = (e: MouseEvent) => {
                if (dropdownOpen) dropdownOpen = false;
        };

        onMount(() => {
                const mq = window.matchMedia('(max-width: 767px)');
                isMobile = mq.matches;
                const mqHandler = (ev: MediaQueryListEvent) => { isMobile = ev.matches; };
                mq.addEventListener('change', mqHandler);

                if (window.innerWidth >= 768) {
                        window.setTimeout(() => textareaEl?.focus(), 0);
                }

                let resizeObserver: ResizeObserver | null = null;
                updateKeyboardInset();
                updateChatInputHeight();
                if (inputShellElement && typeof ResizeObserver !== 'undefined') {
                        resizeObserver = new ResizeObserver(updateChatInputHeight);
                        resizeObserver.observe(inputShellElement);
                }
                window.visualViewport?.addEventListener('resize', updateKeyboardInset);
                window.visualViewport?.addEventListener('scroll', updateKeyboardInset);
                window.addEventListener('resize', updateKeyboardInset);

                const onDrop = (e: DragEvent) => {
                        e.preventDefault();
                        if (e.dataTransfer?.files) Array.from(e.dataTransfer.files).forEach(uploadFile);
                        dragged = false;
                };
                window.addEventListener('dragover', (e) => { e.preventDefault(); dragged = true; });
                window.addEventListener('dragleave', () => { dragged = false; });
                window.addEventListener('drop', onDrop);

                return () => {
                        mq.removeEventListener('change', mqHandler);
                        window.visualViewport?.removeEventListener('resize', updateKeyboardInset);
                        window.visualViewport?.removeEventListener('scroll', updateKeyboardInset);
                        window.removeEventListener('resize', updateKeyboardInset);
                        resizeObserver?.disconnect();
                };
        });

        export const setText = (text: string) => { prompt = text; };
</script>

<svelte:window on:click={handleClickOutside} />

{#if dragged}
        <div class="fixed w-full h-full flex z-50 pointer-events-none">
                <div class="absolute w-full h-full backdrop-blur bg-gray-800/40 flex justify-center">
                        <div class="m-auto"><AddFilesPlaceholder /></div>
                </div>
        </div>
{/if}

<div class="mobile-input-spacer" aria-hidden="true"></div>

<div class="chat-input-shell w-full" bind:this={inputShellElement}>
        <div class="bg-white md:bg-[#fcfcfc] dark:bg-black">
                <div class="max-w-3xl px-2.5 mx-auto">
                        <div class="pb-2">

                                <!-- Hidden file inputs -->
                                <input bind:this={cameraInputEl} type="file" accept="image/*" capture="environment" class="hidden" on:change={handleFilesChange} />
                                <input bind:this={photosInputEl} type="file" accept="image/*" multiple class="hidden" on:change={handleFilesChange} />
                                <input bind:this={filesInputEl} type="file" multiple class="hidden" on:change={handleFilesChange} />

                                <form
                                        class="w-full"
                                        on:submit|preventDefault={() => { if (responsePending) handleStopResponse(); else handleSubmit(); }}
                                >
                                        <!-- Main input shell -->
                                        <div
                                                class="input-shell-grid gap-x-2 gap-y-1 items-center bg-white dark:bg-neutral-900 px-2 py-1.5 border-[0.5px] border-neutral-200 dark:border-neutral-800 shadow-[0_4px_24px_rgba(0,0,0,0.10)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.4)] w-full rounded-[2rem]"
                                                class:input-shell-grid--multiline={isMultiline}
                                        >

                                                <!-- Desktop: plus button with dropdown INSIDE -->
                                                {#if !isMobile}
                                                        <div class="relative shrink-0" style="grid-area: plus;">
                                                                <button
                                                                        type="button"
                                                                        aria-label="Dodaj"
                                                                        on:click|stopPropagation={() => { dropdownOpen = !dropdownOpen; }}
                                                                        class="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-black dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                                                                >
                                                                                                                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                                                                                <path d="M12 3.59998C12.5891 3.59998 13.0666 4.07754 13.0666 4.66664V10.9333H19.3333C19.9224 10.9333 20.4 11.4109 20.4 12C20.4 12.5891 19.9224 13.0666 19.3333 13.0666H13.0666V19.3333C13.0666 19.9224 12.5891 20.4 12 20.4C11.4109 20.4 10.9333 19.9224 10.9333 19.3333V13.0666H4.66664C4.07754 13.0666 3.59998 12.5891 3.59998 12C3.59998 11.4109 4.07754 10.9333 4.66664 10.9333H10.9333V4.66664C10.9333 4.07754 11.4109 3.59998 12 3.59998Z" fill="currentColor"/>
                                                                        </svg>
                                                                </button>

                                                                {#if dropdownOpen}
                                                                        <div
                                                                                class="absolute bottom-full left-0 mb-2 z-50 min-w-[180px] rounded-2xl bg-white dark:bg-[#1c1c1c] p-1 shadow-[0_4px_24px_rgba(0,0,0,0.08),0_0_0_1px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.06)]"
                                                                                on:click|stopPropagation
                                                                        >
                                                                                <!-- Camera -->
                                                                                <button
                                                                                        type="button"
                                                                                        on:click={() => handlePick('camera')}
                                                                                        class="flex items-center gap-3 w-full rounded-2xl px-3 py-2 text-sm text-neutral-800 dark:text-neutral-100 cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-all duration-150 outline-none"
                                                                                >
                                                                                        <span class="inline-flex h-5 w-5 items-center justify-center text-neutral-500 dark:text-neutral-400">
                                                                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M12 4C10.8908 4 9.92091 4.60141 9.40069 5.50073C9.22194 5.80972 8.89205 6 8.53508 6H7.8C6.94342 6 6.36113 6.00078 5.91104 6.03755C5.47262 6.07337 5.24842 6.1383 5.09202 6.21799C4.7157 6.40973 4.40973 6.71569 4.21799 7.09202C4.1383 7.24842 4.07337 7.47262 4.03755 7.91104C4.00078 8.36113 4 8.94342 4 9.8V15.2C4 16.0566 4.00078 16.6389 4.03755 17.089C4.07337 17.5274 4.1383 17.7516 4.21799 17.908C4.40973 18.2843 4.7157 18.5903 5.09202 18.782C5.24842 18.8617 5.47262 18.9266 5.91104 18.9624C6.36113 18.9992 6.94342 19 7.8 19H16.2C17.0566 19 17.6389 18.9992 18.089 18.9624C18.5274 18.9266 18.7516 18.8617 18.908 18.782C19.2843 18.5903 19.5903 18.2843 19.782 17.908C19.8617 17.7516 19.9266 17.5274 19.9624 17.089C19.9992 16.6389 20 16.0566 20 15.2V9.8C20 8.94342 19.9992 8.36113 19.9624 7.91104C19.9266 7.47262 19.8617 7.24842 19.782 7.09202C19.5903 6.71569 19.2843 6.40973 18.908 6.21799C18.7516 6.1383 18.5274 6.07337 18.089 6.03755C17.6389 6.00078 17.0566 6 16.2 6H15.4648C15.1079 6 14.778 5.80972 14.5992 5.50073C14.079 4.60141 13.1091 4 12 4ZM7.99973 4C8.91084 2.78702 10.363 2 12 2C13.6369 2 15.0891 2.78702 16.0002 4L16.2413 4C17.0463 3.99999 17.7106 3.99998 18.2518 4.04419C18.8139 4.09012 19.3306 4.18868 19.816 4.43597C20.5686 4.81947 21.1805 5.43139 21.564 6.18404C21.8113 6.66937 21.9099 7.18608 21.9558 7.74817C22 8.28936 22 8.95372 22 9.75868V15.2413C22 16.0463 22 16.7106 21.9558 17.2518C21.9099 17.8139 21.8113 18.3306 21.564 18.816C21.1805 19.5686 20.5686 20.1805 19.816 20.564C19.3306 20.8113 18.8139 20.9099 18.2518 20.9558C17.7106 21 17.0463 21 16.2413 21H7.75868C6.95372 21 6.28936 21 5.74817 20.9558C5.18608 20.9099 4.66937 20.8113 4.18404 20.564C3.43139 20.1805 2.81947 19.5686 2.43597 18.816C2.18868 18.3306 2.09012 17.8139 2.04419 17.2518C1.99998 16.7106 1.99999 16.0463 2 15.2413V9.7587C1.99999 8.95373 1.99998 8.28937 2.04419 7.74817C2.09012 7.18608 2.18868 6.66937 2.43597 6.18404C2.81947 5.43139 3.43139 4.81947 4.18404 4.43597C4.66937 4.18868 5.18608 4.09012 5.74817 4.04419C6.28937 3.99998 6.95373 3.99999 7.7587 4L7.99973 4ZM12 10C10.7573 10 9.74995 11.0074 9.74995 12.25C9.74995 13.4926 10.7573 14.5 12 14.5C13.2426 14.5 14.25 13.4926 14.25 12.25C14.25 11.0074 13.2426 10 12 10ZM7.74995 12.25C7.74995 9.90279 9.65274 8 12 8C14.3472 8 16.25 9.90279 16.25 12.25C16.25 14.5972 14.3472 16.5 12 16.5C9.65274 16.5 7.74995 14.5972 7.74995 12.25Z" fill="currentColor"/></svg>
                                                                                        </span>
                                                                                        Aparat
                                                                                </button>
                                                                                <!-- Photos -->
                                                                                <button
                                                                                        type="button"
                                                                                        on:click={() => handlePick('photos')}
                                                                                        class="flex items-center gap-3 w-full rounded-2xl px-3 py-2 text-sm text-neutral-800 dark:text-neutral-100 cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-all duration-150 outline-none"
                                                                                >
                                                                                        <span class="inline-flex h-5 w-5 items-center justify-center text-neutral-500 dark:text-neutral-400">
                                                                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M8.7587 3H15.2413C16.0463 2.99999 16.7106 2.99998 17.2518 3.04419C17.8139 3.09012 18.3306 3.18868 18.816 3.43597C19.5686 3.81947 20.1805 4.43139 20.564 5.18404C20.8113 5.66937 20.9099 6.18608 20.9558 6.74817C21 7.28936 21 7.95372 21 8.75868V15.2413C21 16.0463 21 16.7106 20.9558 17.2518C20.9099 17.8139 20.8113 18.3306 20.564 18.816C20.1805 19.5686 19.5686 20.1805 18.816 20.564C18.3306 20.8113 17.8139 20.9099 17.2518 20.9558C16.7106 21 16.0463 21 15.2413 21H8.75868C7.95372 21 7.28936 21 6.74817 20.9558C6.18608 20.9099 5.66937 20.8113 5.18404 20.564C4.43139 20.1805 3.81947 19.5686 3.43597 18.816C3.18868 18.3306 3.09012 17.8139 3.04419 17.2518C2.99998 16.7106 2.99999 16.0463 3 15.2413V8.7587C2.99999 7.95373 2.99998 7.28937 3.04419 6.74817C3.09012 6.18608 3.18868 5.66937 3.43597 5.18404C3.81947 4.43139 4.43139 3.81947 5.18404 3.43597C5.66937 3.18868 6.18608 3.09012 6.74817 3.04419C7.28937 2.99998 7.95373 2.99999 8.7587 3ZM6.91104 5.03755C6.47262 5.07337 6.24842 5.1383 6.09202 5.21799C5.7157 5.40973 5.40973 5.7157 5.21799 6.09202C5.1383 6.24842 5.07337 6.47262 5.03755 6.91104C5.00078 7.36113 5 7.94342 5 8.8V13.5857L5.87868 12.707C7.05026 11.5355 8.94975 11.5355 10.1213 12.7071L16.4073 18.9931C16.6681 18.9878 16.8913 18.9786 17.089 18.9624C17.5274 18.9266 17.7516 18.8617 17.908 18.782C18.2843 18.5903 18.5903 18.2843 18.782 17.908C18.8617 17.7516 18.9266 17.5274 18.9624 17.089C18.9992 16.6389 19 16.0566 19 15.2V8.8C19 7.94342 18.9992 7.36113 18.9624 6.91104C18.9266 6.47262 18.8617 6.24842 18.782 6.09202C18.5903 5.7157 18.2843 5.40973 17.908 5.21799C17.7516 5.1383 17.5274 5.07337 17.089 5.03755C16.6389 5.00078 16.0566 5 15.2 5H8.8C7.94342 5 7.36113 5.00078 6.91104 5.03755ZM13.5858 19L8.70711 14.1213C8.31658 13.7307 7.68342 13.7307 7.2929 14.1213L5.00694 16.4072C5.01219 16.668 5.0214 16.8912 5.03755 17.089C5.07337 17.5274 5.1383 17.7516 5.21799 17.908C5.40973 18.2843 5.7157 18.5903 6.09202 18.782C6.24842 18.8617 6.47262 18.9266 6.91104 18.9624C7.36113 18.9992 7.94342 19 8.8 19H13.5858ZM14.5 8.5C13.9477 8.5 13.5 8.94772 13.5 9.5C13.5 10.0523 13.9477 10.5 14.5 10.5C15.0523 10.5 15.5 10.0523 15.5 9.5C15.5 8.94772 15.0523 8.5 14.5 8.5ZM11.5 9.5C11.5 7.84315 12.8431 6.5 14.5 6.5C16.1569 6.5 17.5 7.84315 17.5 9.5C17.5 11.1569 16.1569 12.5 14.5 12.5C12.8431 12.5 11.5 11.1569 11.5 9.5Z" fill="currentColor"/></svg>
                                                                                        </span>
                                                                                        Zdjęcia
                                                                                </button>
                                                                                <!-- Files -->
                                                                                <button
                                                                                        type="button"
                                                                                        on:click={() => handlePick('files')}
                                                                                        class="flex items-center gap-3 w-full rounded-2xl px-3 py-2 text-sm text-neutral-800 dark:text-neutral-100 cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-all duration-150 outline-none"
                                                                                >
                                                                                        <span class="inline-flex h-5 w-5 items-center justify-center text-neutral-500 dark:text-neutral-400">
                                                                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M9 7C9 4.23858 11.2386 2 14 2C16.7614 2 19 4.23858 19 7V15C19 18.866 15.866 22 12 22C8.13401 22 5 18.866 5 15V9C5 8.44772 5.44772 8 6 8C6.55228 8 7 8.44772 7 9V15C7 17.7614 9.23858 20 12 20C14.7614 20 17 17.7614 17 15V7C17 5.34315 15.6569 4 14 4C12.3431 4 11 5.34315 11 7V15C11 15.5523 11.4477 16 12 16C12.5523 16 13 15.5523 13 15V9C13 8.44772 13.4477 8 14 8C14.5523 8 15 8.44772 15 9V15C15 16.6569 13.6569 18 12 18C10.3431 18 9 16.6569 9 15V7Z" fill="currentColor"/></svg>
                                                                                        </span>
                                                                                        Pliki
                                                                                </button>
                                                                        </div>
                                                                {/if}
                                                        </div>
                                                {/if}

                                                <!-- Mobile: plus button INSIDE -->
                                                {#if isMobile}
                                                        <button
                                                                type="button"
                                                                aria-label="Dodaj"
                                                                on:click|stopPropagation={() => { drawerOpen = true; }}
                                                                class="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-black dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                                                                style="grid-area: plus;"
                                                        >
                                                                                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                                                                <path d="M12 3.59998C12.5891 3.59998 13.0666 4.07754 13.0666 4.66664V10.9333H19.3333C19.9224 10.9333 20.4 11.4109 20.4 12C20.4 12.5891 19.9224 13.0666 19.3333 13.0666H13.0666V19.3333C13.0666 19.9224 12.5891 20.4 12 20.4C11.4109 20.4 10.9333 19.9224 10.9333 19.3333V13.0666H4.66664C4.07754 13.0666 3.59998 12.5891 3.59998 12C3.59998 11.4109 4.07754 10.9333 4.66664 10.9333H10.9333V4.66664C10.9333 4.07754 11.4109 3.59998 12 3.59998Z" fill="currentColor"/>
                                                        </svg>
                                                        </button>
                                                {/if}

                                                <!-- Textarea -->
                                                <textarea
                                                        bind:this={textareaEl}
                                                        id="chat-textarea"
                                                        bind:value={prompt}
                                                        on:keydown={handleKeyDown}
                                                        on:paste={handlePaste}
                                                        on:input={adjustHeight}
                                                        on:focus={() => { isFocused = true; }}
                                                        on:blur={() => { isFocused = false; }}
                                                        {placeholder}
                                                        disabled={responsePending && isStopping}
                                                        rows={1}
                                                        style="grid-area: text;"
                                                        class="bg-transparent pl-2 pr-1 py-1.5 text-[16px] font-medium text-black dark:text-neutral-100 placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:outline-none disabled:opacity-60 resize-none leading-normal overflow-y-auto max-h-[240px] scrollbar-none w-full"
                                                />

                                                <!-- Submit / Stop button -->
                                                <button
                                                        type="submit"
                                                        aria-label={responsePending ? 'Zatrzymaj' : 'Wyślij'}
                                                        class="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full bg-black dark:bg-white text-white dark:text-black hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors"
                                                        style="grid-area: submit;"
                                                >
                                                        {#if responsePending}
                                                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" class="h-4 w-4">
                                                                        <rect width="18" height="18" x="3" y="3" rx="2"/>
                                                                </svg>
                                                        {:else}
                                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" class="h-[26px] w-[26px]">
                                                                        <path d="M11.293 5.293a1 1 0 0 1 1.414 0l5 5a1 1 0 0 1-1.414 1.414L13 8.414V18a1 1 0 1 1-2 0V8.414l-3.293 3.293a1 1 0 0 1-1.414-1.414l5-5Z" fill="currentColor"/>
                                                                </svg>
                                                        {/if}
                                                </button>
                                        </div>
                                </form>
                        </div>
                </div>
        </div>
</div>

<!-- Mobile bottom sheet -->
{#if isMobile && drawerOpen}
        <div class="fixed inset-0 z-[65] bg-black/30" on:click={() => { drawerOpen = false; }} role="button" aria-label="Zamknij" tabindex="0" on:keydown={(e) => { if (e.key === 'Escape') drawerOpen = false; }} />
        <div
                class="fixed bottom-0 left-0 right-0 z-[70] rounded-t-3xl bg-white dark:bg-neutral-900 px-4 pb-10 pt-4 shadow-2xl"
                transition:fly={{ y: 300, duration: 300 }}
        >
                <div class="mx-auto mb-5 h-1 w-10 rounded-full bg-neutral-300 dark:bg-neutral-600" />
                <div class="grid grid-cols-3 gap-3">
                        <!-- Camera -->
                        <button
                                type="button"
                                on:click={() => handlePick('camera')}
                                class="flex flex-col items-center justify-center gap-2 rounded-2xl bg-neutral-100 dark:bg-neutral-800 py-5 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                        >
                                <span class="inline-flex h-6 w-6 items-center justify-center">
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M12 4C10.8908 4 9.92091 4.60141 9.40069 5.50073C9.22194 5.80972 8.89205 6 8.53508 6H7.8C6.94342 6 6.36113 6.00078 5.91104 6.03755C5.47262 6.07337 5.24842 6.1383 5.09202 6.21799C4.7157 6.40973 4.40973 6.71569 4.21799 7.09202C4.1383 7.24842 4.07337 7.47262 4.03755 7.91104C4.00078 8.36113 4 8.94342 4 9.8V15.2C4 16.0566 4.00078 16.6389 4.03755 17.089C4.07337 17.5274 4.1383 17.7516 4.21799 17.908C4.40973 18.2843 4.7157 18.5903 5.09202 18.782C5.24842 18.8617 5.47262 18.9266 5.91104 18.9624C6.36113 18.9992 6.94342 19 7.8 19H16.2C17.0566 19 17.6389 18.9992 18.089 18.9624C18.5274 18.9266 18.7516 18.8617 18.908 18.782C19.2843 18.5903 19.5903 18.2843 19.782 17.908C19.8617 17.7516 19.9266 17.5274 19.9624 17.089C19.9992 16.6389 20 16.0566 20 15.2V9.8C20 8.94342 19.9992 8.36113 19.9624 7.91104C19.9266 7.47262 19.8617 7.24842 19.782 7.09202C19.5903 6.71569 19.2843 6.40973 18.908 6.21799C18.7516 6.1383 18.5274 6.07337 18.089 6.03755C17.6389 6.00078 17.0566 6 16.2 6H15.4648C15.1079 6 14.778 5.80972 14.5992 5.50073C14.079 4.60141 13.1091 4 12 4ZM7.99973 4C8.91084 2.78702 10.363 2 12 2C13.6369 2 15.0891 2.78702 16.0002 4L16.2413 4C17.0463 3.99999 17.7106 3.99998 18.2518 4.04419C18.8139 4.09012 19.3306 4.18868 19.816 4.43597C20.5686 4.81947 21.1805 5.43139 21.564 6.18404C21.8113 6.66937 21.9099 7.18608 21.9558 7.74817C22 8.28936 22 8.95372 22 9.75868V15.2413C22 16.0463 22 16.7106 21.9558 17.2518C21.9099 17.8139 21.8113 18.3306 21.564 18.816C21.1805 19.5686 20.5686 20.1805 19.816 20.564C19.3306 20.8113 18.8139 20.9099 18.2518 20.9558C17.7106 21 17.0463 21 16.2413 21H7.75868C6.95372 21 6.28936 21 5.74817 20.9558C5.18608 20.9099 4.66937 20.8113 4.18404 20.564C3.43139 20.1805 2.81947 19.5686 2.43597 18.816C2.18868 18.3306 2.09012 17.8139 2.04419 17.2518C1.99998 16.7106 1.99999 16.0463 2 15.2413V9.7587C1.99999 8.95373 1.99998 8.28937 2.04419 7.74817C2.09012 7.18608 2.18868 6.66937 2.43597 6.18404C2.81947 5.43139 3.43139 4.81947 4.18404 4.43597C4.66937 4.18868 5.18608 4.09012 5.74817 4.04419C6.28937 3.99998 6.95373 3.99999 7.7587 4L7.99973 4ZM12 10C10.7573 10 9.74995 11.0074 9.74995 12.25C9.74995 13.4926 10.7573 14.5 12 14.5C13.2426 14.5 14.25 13.4926 14.25 12.25C14.25 11.0074 13.2426 10 12 10ZM7.74995 12.25C7.74995 9.90279 9.65274 8 12 8C14.3472 8 16.25 9.90279 16.25 12.25C16.25 14.5972 14.3472 16.5 12 16.5C9.65274 16.5 7.74995 14.5972 7.74995 12.25Z" fill="currentColor"/></svg>
                                </span>
                                <span class="text-xs font-medium">Aparat</span>
                        </button>
                        <!-- Photos -->
                        <button
                                type="button"
                                on:click={() => handlePick('photos')}
                                class="flex flex-col items-center justify-center gap-2 rounded-2xl bg-neutral-100 dark:bg-neutral-800 py-5 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                        >
                                <span class="inline-flex h-6 w-6 items-center justify-center">
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M8.7587 3H15.2413C16.0463 2.99999 16.7106 2.99998 17.2518 3.04419C17.8139 3.09012 18.3306 3.18868 18.816 3.43597C19.5686 3.81947 20.1805 4.43139 20.564 5.18404C20.8113 5.66937 20.9099 6.18608 20.9558 6.74817C21 7.28936 21 7.95372 21 8.75868V15.2413C21 16.0463 21 16.7106 20.9558 17.2518C20.9099 17.8139 20.8113 18.3306 20.564 18.816C20.1805 19.5686 19.5686 20.1805 18.816 20.564C18.3306 20.8113 17.8139 20.9099 17.2518 20.9558C16.7106 21 16.0463 21 15.2413 21H8.75868C7.95372 21 7.28936 21 6.74817 20.9558C6.18608 20.9099 5.66937 20.8113 5.18404 20.564C4.43139 20.1805 3.81947 19.5686 3.43597 18.816C3.18868 18.3306 3.09012 17.8139 3.04419 17.2518C2.99998 16.7106 2.99999 16.0463 3 15.2413V8.7587C2.99999 7.95373 2.99998 7.28937 3.04419 6.74817C3.09012 6.18608 3.18868 5.66937 3.43597 5.18404C3.81947 4.43139 4.43139 3.81947 5.18404 3.43597C5.66937 3.18868 6.18608 3.09012 6.74817 3.04419C7.28937 2.99998 7.95373 2.99999 8.7587 3ZM6.91104 5.03755C6.47262 5.07337 6.24842 5.1383 6.09202 5.21799C5.7157 5.40973 5.40973 5.7157 5.21799 6.09202C5.1383 6.24842 5.07337 6.47262 5.03755 6.91104C5.00078 7.36113 5 7.94342 5 8.8V13.5857L5.87868 12.707C7.05026 11.5355 8.94975 11.5355 10.1213 12.7071L16.4073 18.9931C16.6681 18.9878 16.8913 18.9786 17.089 18.9624C17.5274 18.9266 17.7516 18.8617 17.908 18.782C18.2843 18.5903 18.5903 18.2843 18.782 17.908C18.8617 17.7516 18.9266 17.5274 18.9624 17.089C18.9992 16.6389 19 16.0566 19 15.2V8.8C19 7.94342 18.9992 7.36113 18.9624 6.91104C18.9266 6.47262 18.8617 6.24842 18.782 6.09202C18.5903 5.7157 18.2843 5.40973 17.908 5.21799C17.7516 5.1383 17.5274 5.07337 17.089 5.03755C16.6389 5.00078 16.0566 5 15.2 5H8.8C7.94342 5 7.36113 5.00078 6.91104 5.03755ZM13.5858 19L8.70711 14.1213C8.31658 13.7307 7.68342 13.7307 7.2929 14.1213L5.00694 16.4072C5.01219 16.668 5.0214 16.8912 5.03755 17.089C5.07337 17.5274 5.1383 17.7516 5.21799 17.908C5.40973 18.2843 5.7157 18.5903 6.09202 18.782C6.24842 18.8617 6.47262 18.9266 6.91104 18.9624C7.36113 18.9992 7.94342 19 8.8 19H13.5858ZM14.5 8.5C13.9477 8.5 13.5 8.94772 13.5 9.5C13.5 10.0523 13.9477 10.5 14.5 10.5C15.0523 10.5 15.5 10.0523 15.5 9.5C15.5 8.94772 15.0523 8.5 14.5 8.5ZM11.5 9.5C11.5 7.84315 12.8431 6.5 14.5 6.5C16.1569 6.5 17.5 7.84315 17.5 9.5C17.5 11.1569 16.1569 12.5 14.5 12.5C12.8431 12.5 11.5 11.1569 11.5 9.5Z" fill="currentColor"/></svg>
                                </span>
                                <span class="text-xs font-medium">Zdjęcia</span>
                        </button>
                        <!-- Files -->
                        <button
                                type="button"
                                on:click={() => handlePick('files')}
                                class="flex flex-col items-center justify-center gap-2 rounded-2xl bg-neutral-100 dark:bg-neutral-800 py-5 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                        >
                                <span class="inline-flex h-6 w-6 items-center justify-center">
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M9 7C9 4.23858 11.2386 2 14 2C16.7614 2 19 4.23858 19 7V15C19 18.866 15.866 22 12 22C8.13401 22 5 18.866 5 15V9C5 8.44772 5.44772 8 6 8C6.55228 8 7 8.44772 7 9V15C7 17.7614 9.23858 20 12 20C14.7614 20 17 17.7614 17 15V7C17 5.34315 15.6569 4 14 4C12.3431 4 11 5.34315 11 7V15C11 15.5523 11.4477 16 12 16C12.5523 16 13 15.5523 13 15V9C13 8.44772 13.4477 8 14 8C14.5523 8 15 8.44772 15 9V15C15 16.6569 13.6569 18 12 18C10.3431 18 9 16.6569 9 15V7Z" fill="currentColor"/></svg>
                                </span>
                                <span class="text-xs font-medium">Pliki</span>
                        </button>
                </div>
        </div>
{/if}

<style>
        .mobile-input-spacer {
                display: none;
        }

        @media (max-width: 767px) {
                .mobile-input-spacer {
                        display: block;
                        height: calc(var(--chat-input-height, 88px) + env(safe-area-inset-bottom, 0px) + 12px);
                        flex-shrink: 0;
                }

                .chat-input-shell {
                        position: fixed;
                        left: 0;
                        right: 0;
                        bottom: calc(var(--chat-keyboard-inset, 0px) + 2px);
                        z-index: 60;
                        transition: bottom 120ms ease-out;
                        padding-bottom: env(safe-area-inset-bottom, 0px);
                }
        }

        #chat-textarea {
                line-height: 1.5;
                overflow-y: hidden;
        }

        #chat-textarea::-webkit-scrollbar {
                display: none;
        }

        #chat-textarea {
                -ms-overflow-style: none;
                scrollbar-width: none;
        }

        .input-shell-grid {
                display: grid;
                grid-template-columns: auto 1fr auto;
                grid-template-rows: auto;
                grid-template-areas: "plus text submit";
        }

        .input-shell-grid--multiline {
                grid-template-rows: auto auto;
                grid-template-areas:
                        "text text text"
                        "plus . submit";
        }
</style>
