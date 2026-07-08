<script lang="ts">
        import { toast } from 'svelte-sonner';
        import { createEventDispatcher, onMount, getContext } from 'svelte';
        import { getLanguages, changeLanguage } from '$lib/i18n';
        const dispatch = createEventDispatcher();

        import { config, models, settings, theme, user } from '$lib/stores';

        const i18n = getContext('i18n');

        import AdvancedParams from './Advanced/AdvancedParams.svelte';
        import Textarea from '$lib/components/common/Textarea.svelte';
        import Select from '$lib/components/common/Select.svelte';
        import ChevronDown from '$lib/components/icons/ChevronDown.svelte';
        import Check from '$lib/components/icons/Check.svelte';
        export let saveSettings: Function;
        export let getModels: Function;

        // General
        let themes = ['dark', 'light'];
        let selectedTheme = 'system';

        const allowedLanguageCodes = ['en-US', 'cs-CZ', 'nl-NL', 'fr-FR', 'de-DE', 'pl-PL'];

        const themeItems = [
                { value: 'system', label: 'Systemowy' },
                { value: 'dark', label: 'Ciemny' },
                { value: 'light', label: 'Jasny' }
        ];

        let languages: Awaited<ReturnType<typeof getLanguages>> = [];
        let lang = $i18n.language;
        let notificationEnabled = false;
        let system = '';
        let defaultModelId = '';

        let showAdvanced = false;
        let mounted = false;
        let autoSaveTimeout: ReturnType<typeof setTimeout> | null = null;

        const toggleNotification = async () => {
                const permission = await Notification.requestPermission();

                if (permission === 'granted') {
                        notificationEnabled = !notificationEnabled;
                        saveSettings({ notificationEnabled: notificationEnabled });
                } else {
                        toast.error(
                                $i18n.t(
                                        'Response notifications cannot be activated as the website permissions have been denied. Please visit your browser settings to grant the necessary access.'
                                )
                        );
                }
        };

        let params = {
                // Advanced
                stream_response: null,
                stream_delta_chunk_size: null,
                function_calling: null,
                seed: null,
                temperature: null,
                reasoning_effort: null,
                logit_bias: null,
                frequency_penalty: null,
                presence_penalty: null,
                repeat_penalty: null,
                repeat_last_n: null,
                mirostat: null,
                mirostat_eta: null,
                mirostat_tau: null,
                top_k: null,
                top_p: null,
                min_p: null,
                stop: null,
                tfs_z: null,
                num_ctx: null,
                num_batch: null,
                num_keep: null,
                max_tokens: null,
                num_gpu: null
        };

        const saveHandler = async () => {
                saveSettings({
                        models: defaultModelId ? [defaultModelId] : undefined,
                        system: system !== '' ? system : undefined,
                        params: {
                                stream_response: params.stream_response !== null ? params.stream_response : undefined,
                                stream_delta_chunk_size:
                                        params.stream_delta_chunk_size !== null ? params.stream_delta_chunk_size : undefined,
                                function_calling: params.function_calling !== null ? params.function_calling : undefined,
                                seed: (params.seed !== null ? params.seed : undefined) ?? undefined,
                                stop: params.stop ? params.stop.split(',').filter((e) => e) : undefined,
                                temperature: params.temperature !== null ? params.temperature : undefined,
                                reasoning_effort: params.reasoning_effort !== null ? params.reasoning_effort : undefined,
                                logit_bias: params.logit_bias !== null ? params.logit_bias : undefined,
                                frequency_penalty: params.frequency_penalty !== null ? params.frequency_penalty : undefined,
                                presence_penalty: params.frequency_penalty !== null ? params.frequency_penalty : undefined,
                                repeat_penalty: params.frequency_penalty !== null ? params.frequency_penalty : undefined,
                                repeat_last_n: params.repeat_last_n !== null ? params.repeat_last_n : undefined,
                                mirostat: params.mirostat !== null ? params.mirostat : undefined,
                                mirostat_eta: params.mirostat_eta !== null ? params.mirostat_eta : undefined,
                                mirostat_tau: params.mirostat_tau !== null ? params.mirostat_tau : undefined,
                                top_k: params.top_k !== null ? params.top_k : undefined,
                                top_p: params.top_p !== null ? params.top_p : undefined,
                                min_p: params.min_p !== null ? params.min_p : undefined,
                                tfs_z: params.tfs_z !== null ? params.tfs_z : undefined,
                                num_ctx: params.num_ctx !== null ? params.num_ctx : undefined,
                                num_batch: params.num_batch !== null ? params.num_batch : undefined,
                                num_keep: params.num_keep !== null ? params.num_keep : undefined,
                                max_tokens: params.max_tokens !== null ? params.max_tokens : undefined,
                                use_mmap: params.use_mmap !== null ? params.use_mmap : undefined,
                                use_mlock: params.use_mlock !== null ? params.use_mlock : undefined,
                                num_thread: params.num_thread !== null ? params.num_thread : undefined,
                                num_gpu: params.num_gpu !== null ? params.num_gpu : undefined,
                                think: params.think !== null ? params.think : undefined,
                                keep_alive: params.keep_alive !== null ? params.keep_alive : undefined,
                                format: params.format !== null ? params.format : undefined
                        }
                });
                dispatch('save');
        };

        const autoSave = () => {
                if (!mounted) {
                        return;
                }

                if (autoSaveTimeout) {
                        clearTimeout(autoSaveTimeout);
                }

                autoSaveTimeout = setTimeout(() => {
                        saveHandler();
                }, 500);
        };

        $: if (mounted) {
                defaultModelId;
                system;
                params;
                autoSave();
        }

        onMount(async () => {
                selectedTheme = localStorage.theme ?? 'system';

                languages = await getLanguages();

                if (!$config?.features?.enable_easter_eggs) {
                        languages = languages.filter((l) => l.code !== 'dg-DG');
                }

                notificationEnabled = $settings.notificationEnabled ?? false;
                system = $settings.system ?? '';
                defaultModelId = $settings?.models?.at(0) ?? '';

                params = { ...params, ...$settings.params };
                params.stop = $settings?.params?.stop ? ($settings?.params?.stop ?? []).join(',') : null;

                mounted = true;
        });

        const applyTheme = (_theme: string) => {
                let themeToApply = _theme === 'oled-dark' ? 'dark' : _theme === 'her' ? 'light' : _theme;

                if (_theme === 'system') {
                        themeToApply = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                }

                if (themeToApply === 'dark' && !_theme.includes('oled')) {
                        document.documentElement.style.setProperty('--color-gray-800', '#333');
                        document.documentElement.style.setProperty('--color-gray-850', '#262626');
                        document.documentElement.style.setProperty('--color-gray-900', '#171717');
                        document.documentElement.style.setProperty('--color-gray-950', '#0d0d0d');
                }

                themes
                        .filter((e) => e !== themeToApply)
                        .forEach((e) => {
                                e.split(' ').forEach((e) => {
                                        document.documentElement.classList.remove(e);
                                });
                        });

                themeToApply.split(' ').forEach((e) => {
                        document.documentElement.classList.add(e);
                });

                const metaThemeColor = document.querySelector('meta[name="theme-color"]');
                if (metaThemeColor) {
                        if (_theme.includes('system')) {
                                const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches
                                        ? 'dark'
                                        : 'light';
                                console.log('Setting system meta theme color: ' + systemTheme);
                                metaThemeColor.setAttribute('content', systemTheme === 'light' ? '#ffffff' : '#171717');
                        } else {
                                console.log('Setting meta theme color: ' + _theme);
                                metaThemeColor.setAttribute(
                                        'content',
                                        _theme === 'dark'
                                                ? '#171717'
                                                : _theme === 'oled-dark'
                                                        ? '#000000'
                                                        : _theme === 'her'
                                                                ? '#983724'
                                                                : '#ffffff'
                                );
                        }
                }

                if (typeof window !== 'undefined' && window.applyTheme) {
                        window.applyTheme();
                }

                if (_theme.includes('oled')) {
                        document.documentElement.style.setProperty('--color-gray-800', '#101010');
                        document.documentElement.style.setProperty('--color-gray-850', '#050505');
                        document.documentElement.style.setProperty('--color-gray-900', '#000000');
                        document.documentElement.style.setProperty('--color-gray-950', '#000000');
                        document.documentElement.classList.add('dark');
                }

                console.log(_theme);
        };

        const themeChangeHandler = (_theme: string) => {
                theme.set(_theme);
                localStorage.setItem('theme', _theme);
                applyTheme(_theme);
        };
</script>

<div class="flex flex-col h-full justify-between text-sm" id="tab-general">
        <div class="  overflow-y-scroll max-h-[28rem] md:max-h-full">
                <div class="">
                        <div class=" mb-1 text-sm font-medium">{$i18n.t('WebUI Settings')}</div>

                        <div class="flex w-full justify-between font-normal py-1.5">
                                <div class="self-center text-xs font-normal">{$i18n.t('Theme')}</div>
                                <div class="flex items-center relative">
                                        <Select
                                                value={selectedTheme}
                                                items={themeItems}
                                                align="end"
                                                triggerClass="flex items-center gap-1 font-medium text-gray-900 dark:text-white outline-none"
                                                contentClass="rounded-2xl min-w-[140px] p-1 bg-white dark:bg-[#1c1c1c] shadow-[0_4px_24px_rgba(0,0,0,0.08),0_0_0_1px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.06)]"
                                                itemClass="relative flex w-full text-left items-center py-2 px-2 text-sm cursor-default select-none outline-none rounded-2xl text-gray-900 dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-all duration-150"
                                                onChange={(v) => {
                                                        selectedTheme = v;
                                                        themeChangeHandler(v);
                                                }}
                                        >
                                                <svelte:fragment slot="trigger" let:selectedLabel>
                                                        <span class="text-[12px] font-normal">{selectedLabel}</span>
                                                        <ChevronDown className="w-4 h-4 text-gray-500 dark:text-gray-400" strokeWidth="2.5" />
                                                </svelte:fragment>
                                                <svelte:fragment slot="item" let:item let:selected>
                                                        <span class="flex-1 font-medium">{item.label}</span>
                                                        {#if selected}
                                                                <Check className="w-4 h-4 shrink-0 ml-6" />
                                                        {/if}
                                                </svelte:fragment>
                                        </Select>
                                </div>
                        </div>

                        <div class="flex w-full justify-between py-1.5">
                                <div class="self-center text-xs font-normal">{$i18n.t('Language')}</div>
                                <div class="flex items-center relative">
                                        <Select
                                                value={lang}
                                                items={languages.filter((l) => allowedLanguageCodes.includes(l.code)).map((l) => ({ value: l.code, label: l.title }))}
                                                align="end"
                                                triggerClass="flex items-center gap-1 font-medium text-gray-900 dark:text-white outline-none"
                                                contentClass="rounded-2xl min-w-[180px] max-h-64 overflow-y-auto p-1 bg-white dark:bg-[#1c1c1c] shadow-[0_4px_24px_rgba(0,0,0,0.08),0_0_0_1px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.06)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                                                itemClass="relative flex w-full text-left items-center py-2 px-2 text-sm cursor-default select-none outline-none rounded-2xl text-gray-900 dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-all duration-150"
                                                onChange={(v) => {
                                                        lang = v;
                                                        changeLanguage(v);
                                                }}
                                        >
                                                <svelte:fragment slot="trigger" let:selectedLabel>
                                                        <span class="text-[12px] font-normal">{selectedLabel}</span>
                                                        <ChevronDown className="w-4 h-4 text-gray-500 dark:text-gray-400" strokeWidth="2.5" />
                                                </svelte:fragment>
                                                <svelte:fragment slot="item" let:item let:selected>
                                                        <span class="flex-1 font-medium pl-0.5">{item.label}</span>
                                                        {#if selected}
                                                                <Check className="w-4 h-4 shrink-0 mr-1" />
                                                        {/if}
                                                </svelte:fragment>
                                        </Select>
                                </div>
                        </div>
                        <div class="flex w-full justify-between py-1.5">
                                <div class="self-center text-xs font-normal">{$i18n.t('Default Model')}</div>
                                <div class="flex items-center relative">
                                        <Select
                                                value={defaultModelId}
                                                items={[
                                                        { value: '', label: $i18n.t('None') },
                                                        ...$models
                                                                .filter((m) => m?.owned_by !== 'arena' && !(m?.arena ?? false))
                                                                .map((m) => ({ value: m.id, label: m.name ?? m.id }))
                                                ]}
                                                align="end"
                                                triggerClass="flex items-center gap-1 font-medium text-gray-900 dark:text-white outline-none max-w-[160px]"
                                                contentClass="rounded-2xl min-w-[180px] max-h-64 overflow-y-auto p-1 bg-white dark:bg-[#1c1c1c] shadow-[0_4px_24px_rgba(0,0,0,0.08),0_0_0_1px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.06)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                                                itemClass="relative flex w-full text-left items-center py-2 px-2 text-sm cursor-default select-none outline-none rounded-2xl text-gray-900 dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-all duration-150"
                                                onChange={(v) => { defaultModelId = v; }}
                                        >
                                                <svelte:fragment slot="trigger" let:selectedLabel>
                                                        <span class="truncate text-[12px] font-normal">{selectedLabel}</span>
                                                        <ChevronDown className="w-4 h-4 shrink-0 text-gray-500 dark:text-gray-400" strokeWidth="2.5" />
                                                </svelte:fragment>
                                                <svelte:fragment slot="item" let:item let:selected>
                                                        <span class="flex-1 font-medium truncate">{item.label}</span>
                                                        {#if selected}
                                                                <Check className="w-4 h-4 shrink-0 mr-1" />
                                                        {/if}
                                                </svelte:fragment>
                                        </Select>
                                </div>
                        </div>

                        {#if $i18n.language === 'en-US' && !($config?.license_metadata ?? false)}
                                <div
                                        class="mb-2 text-xs {($settings?.highContrastMode ?? false)
                                                ? 'text-gray-800 dark:text-gray-100'
                                                : 'text-gray-400 dark:text-gray-500'}"
                                >
                                        Couldn't find your language?
                                        <a
                                                class="font-medium underline {($settings?.highContrastMode ?? false)
                                                        ? 'text-gray-700 dark:text-gray-200'
                                                        : 'text-gray-300'}"
                                                href="https://github.com/open-webui/open-webui/blob/main/docs/CONTRIBUTING.md#-translations-and-internationalization"
                                                target="_blank"
                                        >
                                                Help us translate Open WebUI!
                                        </a>
                                </div>
                        {/if}

                        <div>
                                <div class="py-1.5 flex w-full justify-between">
                                        <div class="self-center text-xs font-normal">{$i18n.t('Notifications')}</div>

                                        <button
                                                class="p-1 px-3 text-xs flex rounded-sm transition"
                                                on:click={() => {
                                                        toggleNotification();
                                                }}
                                                type="button"
                                                role="switch"
                                                aria-checked={notificationEnabled}
                                        >
                                                {#if notificationEnabled === true}
                                                        <span class="ml-2 self-center">{$i18n.t('On')}</span>
                                                {:else}
                                                        <span class="ml-2 self-center">{$i18n.t('Off')}</span>
                                                {/if}
                                        </button>
                                </div>
                        </div>
                </div>

                {#if $user?.role === 'admin' || (($user?.permissions.chat?.controls ?? true) && ($user?.permissions.chat?.system_prompt ?? true))}
                        <hr class="border-gray-100/30 dark:border-gray-850/30 my-3" />

                        <div>
                                <div class=" my-2.5 text-sm font-medium">{$i18n.t('System Prompt')}</div>
                                <Textarea
                                        bind:value={system}
                                        className={'w-full text-sm outline-hidden resize-vertical' +
                                                ($settings.highContrastMode
                                                        ? ' p-2.5 border-2 border-gray-300 dark:border-gray-700 rounded-lg bg-transparent text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 overflow-y-hidden'
                                                        : '  dark:text-gray-300 ')}
                                        rows="4"
                                        placeholder={$i18n.t('Enter system prompt here')}
                                />
                        </div>
                {/if}

                {#if $user?.role === 'admin' || (($user?.permissions.chat?.controls ?? true) && ($user?.permissions.chat?.params ?? true))}
                        <div class="mt-2 space-y-3 pr-1.5">
                                <div class="flex justify-between items-center text-sm">
                                        <div class="  font-medium">{$i18n.t('Advanced Parameters')}</div>
                                        <button
                                                class=" text-xs font-medium {($settings?.highContrastMode ?? false)
                                                        ? 'text-gray-800 dark:text-gray-100'
                                                        : 'text-gray-400 dark:text-gray-500'}"
                                                type="button"
                                                aria-expanded={showAdvanced}
                                                on:click={() => {
                                                        showAdvanced = !showAdvanced;
                                                }}>{showAdvanced ? $i18n.t('Hide') : $i18n.t('Show')}</button
                                        >
                                </div>

                                {#if showAdvanced}
                                        <AdvancedParams admin={$user?.role === 'admin'} bind:params />
                                {/if}
                        </div>
                {/if}
        </div>
</div>
