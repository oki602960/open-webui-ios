<script lang="ts">
        import { toast } from 'svelte-sonner';
        import { onMount, tick, getContext } from 'svelte';
        import { openDB, deleteDB } from 'idb';
        import fileSaver from 'file-saver';
        const { saveAs } = fileSaver;

        import { goto } from '$app/navigation';
        import { page } from '$app/stores';
        import { fade } from 'svelte/transition';

        import { getModels, getToolServersData } from '$lib/apis';
        import { getTools } from '$lib/apis/tools';
        import { getBanners } from '$lib/apis/configs';
        import { getTerminalServers } from '$lib/apis/terminal';
        import { getUserSettings } from '$lib/apis/users';

        import { WEBUI_VERSION, WEBUI_API_BASE_URL } from '$lib/constants';

        import {
                config,
                user,
                settings,
                models,
                knowledge,
                tools,
                functions,
                tags,
                banners,
                showSettings,
                showAdminPanel,
                showShortcuts,
                temporaryChatEnabled,
                toolServers,
                terminalServers,
                selectedTerminalId,
                showSearch,
                showSidebar,
                showControls,
                mobile
        } from '$lib/stores';

        import Sidebar from '$lib/components/layout/Sidebar.svelte';
        import SettingsModal from '$lib/components/chat/SettingsModal.svelte';
        import AdminModal from '$lib/components/admin/AdminModal.svelte';
        import AccountPending from '$lib/components/layout/Overlay/AccountPending.svelte';
        import Spinner from '$lib/components/common/Spinner.svelte';
        import { Shortcut, shortcuts } from '$lib/shortcuts';

        const i18n = getContext('i18n');

        let loaded = false;
        let DB = null;
        let localDBChats = [];

        // iOS keyboard scroll pinning targets (bound in the template below)
        let appElement: HTMLElement;
        let appInnerElement: HTMLElement;

        const clearChatInputStorage = () => {
                const chatInputKeys = Object.keys(localStorage).filter((key) => key.startsWith('chat-input'));
                if (chatInputKeys.length > 0) {
                        chatInputKeys.forEach((key) => {
                                localStorage.removeItem(key);
                        });
                }
        };

        const checkLocalDBChats = async () => {
                try {
                        // Check if IndexedDB exists
                        DB = await openDB('Chats', 1);

                        if (!DB) {
                                return;
                        }

                        const chats = await DB.getAllFromIndex('chats', 'timestamp');
                        localDBChats = chats.map((item, idx) => chats[chats.length - 1 - idx]);

                        if (localDBChats.length === 0) {
                                await deleteDB('Chats');
                        }
                } catch (error) {
                        // IndexedDB Not Found
                }
        };

        const setUserSettings = async (cb: () => Promise<void>) => {
                let userSettings = await getUserSettings(localStorage.token).catch((error) => {
                        console.error(error);
                        return null;
                });

                if (!userSettings) {
                        try {
                                userSettings = JSON.parse(localStorage.getItem('settings') ?? '{}');
                        } catch (e: unknown) {
                                console.error('Failed to parse settings from localStorage', e);
                                userSettings = {};
                        }
                }

                if (userSettings?.ui) {
                        settings.set(userSettings.ui);
                }

                if (cb) {
                        await cb();
                }
        };

        const setModels = async () => {
                models.set(
                        await getModels(
                                localStorage.token,
                                $config?.features?.enable_direct_connections ? ($settings?.directConnections ?? null) : null
                        )
                );
        };

        const setToolServers = async () => {
                let toolServersData = await getToolServersData($settings?.toolServers ?? []);
                toolServersData = toolServersData.filter((data) => {
                        if (!data || data.error) {
                                toast.error(
                                        $i18n.t(`Failed to connect to {{URL}} OpenAPI tool server`, {
                                                URL: data?.url
                                        })
                                );
                                return false;
                        }
                        return true;
                });
                toolServers.set(toolServersData);

                // Inject enabled terminal servers as always-on tool servers
                const enabledTerminals = ($settings?.terminalServers ?? []).filter((s) => s.enabled);
                if (enabledTerminals.length > 0) {
                        let terminalServersData = await getToolServersData(
                                enabledTerminals.map((t) => ({
                                        url: t.url,
                                        auth_type: t.auth_type ?? 'bearer',
                                        key: t.key ?? '',
                                        path: t.path ?? '/openapi.json',
                                        config: { enable: true }
                                }))
                        );
                        terminalServersData = terminalServersData
                                .filter((data) => {
                                        if (!data || data.error) {
                                                toast.error(
                                                        $i18n.t(`Failed to connect to {{URL}} terminal server`, {
                                                                URL: data?.url
                                                        })
                                                );
                                                return false;
                                        }
                                        return true;
                                })
                                .map((data, i) => ({
                                        ...data,
                                        key: enabledTerminals[i]?.key ?? ''
                                }));

                        terminalServers.set(terminalServersData);
                } else {
                        terminalServers.set([]);
                }

                // Fetch terminal servers the user has access to (for FileNav + terminal_id)
                const systemTerminals = await getTerminalServers(localStorage.token);
                if (systemTerminals.length > 0) {
                        // Store with proxy URL and session key for FileNav file browsing
                        const terminalEntries = systemTerminals.map((t) => ({
                                id: t.id,
                                url: `${WEBUI_API_BASE_URL}/terminals/${t.id}`,
                                name: t.name,
                                key: localStorage.token
                        }));
                        terminalServers.update((existing) => [...existing, ...terminalEntries]);
                }
        };

        const setBanners = async () => {
                const bannersData = await getBanners(localStorage.token);
                banners.set(bannersData);
        };

        const setTools = async () => {
                const toolsData = await getTools(localStorage.token);
                tools.set(toolsData);
        };

        onMount(async () => {
                if ($user === undefined || $user === null) {
                        await goto('/auth');
                        return;
                }
                if (!['user', 'admin'].includes($user?.role)) {
                        return;
                }

                clearChatInputStorage();
                await Promise.all([
                        checkLocalDBChats(),
                        setBanners().catch((e) => console.error('Failed to load banners:', e)),
                        setTools().catch((e) => console.error('Failed to load tools:', e)),
                        setUserSettings(async () => {
                                await Promise.all([
                                        setModels().catch((e) => console.error('Failed to load models:', e)),
                                        setToolServers().catch((e) => console.error('Failed to load tool servers:', e))
                                ]);
                        }).catch((e) => console.error('Failed to load user settings:', e))
                ]);

                // Helper function to check if the pressed keys match the shortcut definition
                const isShortcutMatch = (event: KeyboardEvent, shortcut): boolean => {
                        const keys = shortcut?.keys || [];

                        const normalized = keys.map((k) => k.toLowerCase());
                        const needCtrl = normalized.includes('ctrl') || normalized.includes('mod');
                        const needShift = normalized.includes('shift');
                        const needAlt = normalized.includes('alt');

                        const mainKeys = normalized.filter((k) => !['ctrl', 'shift', 'alt', 'mod'].includes(k));

                        // Get the main key pressed
                        const keyPressed = event.key.toLowerCase();

                        // Check modifiers
                        if (needShift && !event.shiftKey) return false;

                        if (needCtrl && !(event.ctrlKey || event.metaKey)) return false;
                        if (!needCtrl && (event.ctrlKey || event.metaKey)) return false;
                        if (needAlt && !event.altKey) return false;
                        if (!needAlt && event.altKey) return false;

                        if (mainKeys.length && !mainKeys.includes(keyPressed)) return false;

                        return true;
                };

                const setupKeyboardShortcuts = () => {
                        document.addEventListener('keydown', async (event) => {
                                if (isShortcutMatch(event, shortcuts[Shortcut.SEARCH])) {
                                        console.log('Shortcut triggered: SEARCH');
                                        event.preventDefault();
                                        showSearch.set(!$showSearch);
                                } else if (isShortcutMatch(event, shortcuts[Shortcut.NEW_CHAT])) {
                                        console.log('Shortcut triggered: NEW_CHAT');
                                        event.preventDefault();
                                        document.getElementById('sidebar-new-chat-button')?.click();
                                } else if (isShortcutMatch(event, shortcuts[Shortcut.FOCUS_INPUT])) {
                                        console.log('Shortcut triggered: FOCUS_INPUT');
                                        event.preventDefault();
                                        document.getElementById('chat-input')?.focus();
                                } else if (isShortcutMatch(event, shortcuts[Shortcut.COPY_LAST_CODE_BLOCK])) {
                                        console.log('Shortcut triggered: COPY_LAST_CODE_BLOCK');
                                        event.preventDefault();
                                        [...document.getElementsByClassName('copy-code-button')]?.at(-1)?.click();
                                } else if (isShortcutMatch(event, shortcuts[Shortcut.COPY_LAST_RESPONSE])) {
                                        console.log('Shortcut triggered: COPY_LAST_RESPONSE');
                                        event.preventDefault();
                                        [...document.getElementsByClassName('copy-response-button')]?.at(-1)?.click();
                                } else if (isShortcutMatch(event, shortcuts[Shortcut.TOGGLE_SIDEBAR])) {
                                        console.log('Shortcut triggered: TOGGLE_SIDEBAR');
                                        event.preventDefault();
                                        showSidebar.set(!$showSidebar);
                                } else if (isShortcutMatch(event, shortcuts[Shortcut.DELETE_CHAT])) {
                                        console.log('Shortcut triggered: DELETE_CHAT');
                                        event.preventDefault();
                                        document.getElementById('delete-chat-button')?.click();
                                } else if (isShortcutMatch(event, shortcuts[Shortcut.OPEN_SETTINGS])) {
                                        console.log('Shortcut triggered: OPEN_SETTINGS');
                                        event.preventDefault();
                                        showSettings.set(!$showSettings);
                                } else if (isShortcutMatch(event, shortcuts[Shortcut.SHOW_SHORTCUTS])) {
                                        console.log('Shortcut triggered: SHOW_SHORTCUTS');
                                        event.preventDefault();
                                        showShortcuts.set(!$showShortcuts);
                                } else if (isShortcutMatch(event, shortcuts[Shortcut.CLOSE_MODAL])) {
                                        console.log('Shortcut triggered: CLOSE_MODAL');
                                        event.preventDefault();
                                        showSettings.set(false);
                                        showShortcuts.set(false);
                                } else if (isShortcutMatch(event, shortcuts[Shortcut.OPEN_MODEL_SELECTOR])) {
                                        console.log('Shortcut triggered: OPEN_MODEL_SELECTOR');
                                        event.preventDefault();
                                        document.getElementById('model-selector-0-button')?.click();
                                } else if (isShortcutMatch(event, shortcuts[Shortcut.NEW_TEMPORARY_CHAT])) {
                                        console.log('Shortcut triggered: NEW_TEMPORARY_CHAT');
                                        event.preventDefault();
                                        if ($user?.role !== 'admin' && $user?.permissions?.chat?.temporary_enforced) {
                                                temporaryChatEnabled.set(true);
                                        } else {
                                                temporaryChatEnabled.set(!$temporaryChatEnabled);
                                        }
                                        await goto('/');
                                        setTimeout(() => {
                                                document.getElementById('new-chat-button')?.click();
                                        }, 0);
                                } else if (isShortcutMatch(event, shortcuts[Shortcut.GENERATE_MESSAGE_PAIR])) {
                                        console.log('Shortcut triggered: GENERATE_MESSAGE_PAIR');
                                        event.preventDefault();
                                        document.getElementById('generate-message-pair-button')?.click();
                                } else if (
                                        isShortcutMatch(event, shortcuts[Shortcut.REGENERATE_RESPONSE]) &&
                                        document.activeElement?.id === 'chat-input'
                                ) {
                                        console.log('Shortcut triggered: REGENERATE_RESPONSE');
                                        event.preventDefault();
                                        [...document.getElementsByClassName('regenerate-response-button')]?.at(-1)?.click();
                                }
                        });
                };
                setupKeyboardShortcuts();

                if ($user?.role === 'admin' || ($user?.permissions?.chat?.temporary ?? true)) {
                        if ($page.url.searchParams.get('temporary-chat') === 'true') {
                                temporaryChatEnabled.set(true);
                        }

                        if ($user?.role !== 'admin' && $user?.permissions?.chat?.temporary_enforced) {
                                temporaryChatEnabled.set(true);
                        }
                }

                // Persist showControls: track open/close state separately from saved size
                // chatControlsSize always retains the last width for openPane()
                await showControls.set(!$mobile ? localStorage.showControls === 'true' : false);
                showControls.subscribe((value) => {
                        localStorage.showControls = value ? 'true' : 'false';
                });

                // Persist selectedTerminalId across page loads
                selectedTerminalId.set(localStorage.selectedTerminalId ?? null);
                selectedTerminalId.subscribe((value) => {
                        if (value === null) {
                                delete localStorage.selectedTerminalId;
                        } else {
                                localStorage.selectedTerminalId = value;
                        }
                });

                await tick();

                loaded = true;
        });

        // --- iOS keyboard scroll pinning ------------------------------------------
        // All iOS browsers (WebKit) ignore interactive-widget and, when a text field
        // is focused, asynchronously scroll every scrollable ancestor — including
        // overflow:hidden containers and the window — to "reveal" the input during
        // the keyboard animation. Our chat input is position:fixed and already
        // visible, so those reveal-scrolls only push the header off-screen.
        // None of the containers pinned here is ever legitimately scrolled (the
        // chat messages list scrolls internally, deeper in the tree), so forcing
        // them back to 0 during keyboard transitions is always safe. Android is
        // untouched: this entire block is gated on html.ios.
        onMount(() => {
                if (!document.documentElement.classList.contains('ios')) return;

                // Only true text-entry controls summon the on-screen keyboard;
                // checkbox/range/file/button inputs must not activate pinning.
                const TEXT_INPUT_TYPES = new Set([
                        'text', 'search', 'email', 'url', 'tel', 'password', 'number',
                        'date', 'datetime-local', 'month', 'time', 'week'
                ]);
                const isTextField = (t: EventTarget | null): boolean => {
                        const el = t as HTMLElement | null;
                        if (!el || !el.tagName) return false;
                        if (el.tagName === 'TEXTAREA' || el.isContentEditable === true) return true;
                        return el.tagName === 'INPUT' && TEXT_INPUT_TYPES.has((el as HTMLInputElement).type);
                };

                let lastBlurAt = -Infinity;
                // Pinning is active while a text field is focused (keyboard open /
                // opening) and briefly after blur (keyboard close animation).
                const pinningActive = () =>
                        isTextField(document.activeElement) || performance.now() - lastBlurAt < 1200;

                // Gate on an actual keyboard-driven viewport disturbance. Hardware-
                // keyboard iPads never disturb the visual viewport (no pinning needed),
                // and pinch-zoom (scale > 1) must never be fought — accessibility
                // panning takes precedence over header pinning.
                const keyboardEngaged = () => {
                        const v = window.visualViewport;
                        if (!v) return false;
                        if (v.scale > 1.01) return false;
                        return v.offsetTop > 0 || window.innerHeight - v.height - v.offsetTop > 1;
                };

                const pinScroll = () => {
                        if (window.scrollY !== 0 || window.scrollX !== 0) window.scrollTo(0, 0);
                        const targets: (Element | null)[] = [
                                document.scrollingElement,
                                document.documentElement,
                                document.body,
                                appElement,
                                appInnerElement
                        ];
                        for (const el of targets) {
                                if (!el) continue;
                                if (el.scrollTop !== 0) el.scrollTop = 0;
                                if (el.scrollLeft !== 0) el.scrollLeft = 0;
                        }
                };

                // Safari applies reveal-scrolls asynchronously through the keyboard
                // animation and not all of them fire scroll events, so pin every frame
                // for the duration of the transition window.
                let rafId = 0;
                const PIN_LOOP_MS = 900;
                const startPinLoop = () => {
                        cancelAnimationFrame(rafId);
                        const startedAt = performance.now();
                        const loop = () => {
                                if (keyboardEngaged()) pinScroll();
                                if (performance.now() - startedAt < PIN_LOOP_MS) {
                                        rafId = requestAnimationFrame(loop);
                                }
                        };
                        rafId = requestAnimationFrame(loop);
                };

                // Event-driven safety net: capture phase sees scrolls of inner
                // containers too; reset pinned containers the moment they budge.
                const onAnyScroll = (e: Event) => {
                        if (!pinningActive() || !keyboardEngaged()) return;
                        const t = e.target;
                        if (
                                t === document ||
                                t === document.documentElement ||
                                t === document.body ||
                                t === appElement ||
                                t === appInnerElement
                        ) {
                                pinScroll();
                        }
                };

                const onFocusIn = (e: FocusEvent) => {
                        if (isTextField(e.target)) startPinLoop();
                };
                const onFocusOut = (e: FocusEvent) => {
                        if (isTextField(e.target)) {
                                lastBlurAt = performance.now();
                                startPinLoop();
                        }
                };
                const onViewportResize = () => {
                        if (pinningActive()) startPinLoop();
                };

                const vv = window.visualViewport;
                document.addEventListener('scroll', onAnyScroll, { capture: true, passive: true });
                document.addEventListener('focusin', onFocusIn);
                document.addEventListener('focusout', onFocusOut);
                vv?.addEventListener('resize', onViewportResize);

                return () => {
                        cancelAnimationFrame(rafId);
                        document.removeEventListener('scroll', onAnyScroll, { capture: true });
                        document.removeEventListener('focusin', onFocusIn);
                        document.removeEventListener('focusout', onFocusOut);
                        vv?.removeEventListener('resize', onViewportResize);
                };
        });

</script>

<SettingsModal bind:show={$showSettings} />
<AdminModal bind:show={$showAdminPanel} />

{#if $user}
        <div bind:this={appElement} class="app relative h-[100svh] overflow-hidden box-border bg-white dark:bg-black" style="padding-top:var(--sat);padding-right:var(--sar);padding-bottom:var(--sab);padding-left:var(--sal)">
                <div
                        bind:this={appInnerElement}
			class=" text-gray-700 dark:text-gray-100 bg-white md:bg-[#fcfcfc] dark:bg-black h-full max-h-full overflow-x-hidden overflow-y-auto flex flex-row justify-end"
                >
                        {#if !['user', 'admin'].includes($user?.role)}
                                <AccountPending />
                        {:else}
                                {#if localDBChats.length > 0}
                                        <div class="fixed w-full h-full flex z-50">
                                                <div
                                                        class="absolute w-full h-full backdrop-blur-md bg-white/20 dark:bg-black/50 flex justify-center"
                                                >
                                                        <div class="m-auto pb-44 flex flex-col justify-center">
                                                                <div class="max-w-md">
                                                                        <div class="text-center dark:text-white text-2xl font-medium z-50">
                                                                                {$i18n.t('Important Update')}<br />
                                                                                {$i18n.t('Action Required for Chat Log Storage')}
                                                                        </div>

                                                                        <div class=" mt-4 text-center text-sm dark:text-gray-200 w-full">
                                                                                {$i18n.t(
                                                                                        "Saving chat logs directly to your browser's storage is no longer supported. Please take a moment to download and delete your chat logs by clicking the button below. Don't worry, you can easily re-import your chat logs to the backend through"
                                                                                )}
                                                                                <span class="font-medium dark:text-white"
                                                                                        >{$i18n.t('Settings')} > {$i18n.t('Chats')} > {$i18n.t('Import Chats')}</span
                                                                                >. {$i18n.t(
                                                                                        'This ensures that your valuable conversations are securely saved to your backend database. Thank you!'
                                                                                )}
                                                                        </div>

                                                                        <div class=" mt-6 mx-auto relative group w-fit">
                                                                                <button
                                                                                        class="relative z-20 flex px-5 py-2 rounded-full bg-white border border-gray-100 dark:border-none hover:bg-gray-100 transition font-medium text-sm"
                                                                                        on:click={async () => {
                                                                                                let blob = new Blob([JSON.stringify(localDBChats)], {
                                                                                                        type: 'application/json'
                                                                                                });
                                                                                                saveAs(blob, `chat-export-${Date.now()}.json`);

                                                                                                const tx = DB.transaction('chats', 'readwrite');
                                                                                                await Promise.all([tx.store.clear(), tx.done]);
                                                                                                await deleteDB('Chats');

                                                                                                localDBChats = [];
                                                                                        }}
                                                                                >
                                                                                        {$i18n.t('Download & Delete')}
                                                                                </button>

                                                                                <button
                                                                                        class="text-xs text-center w-full mt-2 text-gray-400 underline"
                                                                                        on:click={async () => {
                                                                                                localDBChats = [];
                                                                                        }}>{$i18n.t('Close')}</button
                                                                                >
                                                                        </div>
                                                                </div>
                                                        </div>
                                                </div>
                                        </div>
                                {/if}

                                <Sidebar />

                                <div
                                        class="flex-1 min-w-0 h-full"
                                        style="transform: translateX({$showSidebar && $mobile ? '100vw' : '0'}); transition: transform 250ms ease-in-out;"
                                >
                                        {#if loaded}
                                                <slot />
                                        {:else}
                                                <div
                                                        class="w-full h-full flex items-center justify-center"
                                                >
                                                        <Spinner className="size-5" />
                                                </div>
                                        {/if}
                                </div>
                        {/if}
                </div>
        </div>
{/if}

<style>
        .loading {
                display: inline-block;
                clip-path: inset(0 1ch 0 0);
                animation: l 1s steps(3) infinite;
                letter-spacing: -0.5px;
        }

        @keyframes l {
                to {
                        clip-path: inset(0 -1ch 0 0);
                }
        }

        pre[class*='language-'] {
                position: relative;
                overflow: auto;

                /* make space  */
                margin: 5px 0;
                padding: 1.75rem 0 1.75rem 1rem;
                border-radius: 10px;
        }

        pre[class*='language-'] button {
                position: absolute;
                top: 5px;
                right: 5px;

                font-size: 0.9rem;
                padding: 0.15rem;
                background-color: #828282;

                border: ridge 1px #7b7b7c;
                border-radius: 5px;
                text-shadow: #c4c4c4 0 0 2px;
        }

        pre[class*='language-'] button:hover {
                cursor: pointer;
                background-color: #bcbabb;
        }
</style>
