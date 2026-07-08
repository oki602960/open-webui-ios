<script lang="ts">
        import { getContext, onMount, tick } from 'svelte';
        import { toast } from 'svelte-sonner';
        import { config, models, settings, user, mobile, showArchivedChats } from '$lib/stores';
        import { updateUserSettings } from '$lib/apis/users';
        import { getModels as _getModels } from '$lib/apis';
        import { goto } from '$app/navigation';

        import Modal from '../common/Modal.svelte';
        import MobileSettingsDrawer from './MobileSettingsDrawer.svelte';
        import Account from './Settings/Account.svelte';
        import General from './Settings/General.svelte';
        import Interface from './Settings/Interface.svelte';
        import DataControls from './Settings/DataControls.svelte';
        import Personalization from './Settings/Personalization.svelte';
        import XMark from '../icons/XMark.svelte';
        import Connections from './Settings/Connections.svelte';
        import Integrations from './Settings/Integrations.svelte';
        import Applications from './Settings/Applications.svelte';
        import DataControlsIcon from '../icons/DataControlsIcon.svelte';
        import GeneralSettingsIcon from '../icons/GeneralSettingsIcon.svelte';
        import Link from '../icons/Link.svelte';
        import AccountIcon from '../icons/AccountIcon.svelte';
        import IntegrationsIcon from '../icons/IntegrationsIcon.svelte';
        import Face from '../icons/Face.svelte';
        import InterfaceIcon from '../icons/InterfaceIcon.svelte';
        import AdminSettingsIcon from '../icons/AdminSettingsIcon.svelte';

        const i18n = getContext('i18n');

        export let show: boolean | string = false;

        const tabLabels: Record<string, string> = {
                general: 'General',
                interface: 'Interface',
                connections: 'Connections',
                tools: 'Integrations',
                personalization: 'Personalization',
                data_controls: 'Data Controls',
                account: 'Account',
                about: 'About',
                applications: 'Applications'
        };

        $: activeLabel = $i18n.t(tabLabels[selectedTab as string] ?? 'Settings');

        const tabClass = (id: string) =>
                `w-full outline-none flex items-center gap-3 px-3 py-2.5 rounded-full text-[14px] text-left transition-colors ${
                        selectedTab === id
                                ? 'bg-[#f2f2f2] dark:bg-[#272727] text-gray-900 dark:text-white'
                                : 'text-gray-600 dark:text-[#8A8A8D] hover:bg-[#f2f2f2] dark:hover:bg-[#272727] hover:text-gray-900 dark:hover:text-white'
                }`;

        $: if (show) {
                if (typeof show === 'string') {
                        selectedTab = show;
                        show = true;
                }
                addScrollListener();
        } else {
                selectedTab = 'general';
                removeScrollListener();
        }

        interface SettingsTab {
                id: string;
                title: string;
                keywords: string[];
        }

        const allSettings: SettingsTab[] = [
                {
                        id: 'general',
                        title: 'General',
                        keywords: [
                                'advancedparams',
                                'advancedparameters',
                                'advanced params',
                                'advanced parameters',
                                'configuration',
                                'defaultparameters',
                                'default parameters',
                                'defaultsettings',
                                'default settings',
                                'general',
                                'keepalive',
                                'keep alive',
                                'languages',
                                'notifications',
                                'requestmode',
                                'request mode',
                                'systemparameters',
                                'system parameters',
                                'systemprompt',
                                'system prompt',
                                'systemsettings',
                                'system settings',
                                'theme',
                                'translate',
                                'webuisettings',
                                'webui settings'
                        ]
                },
                {
                        id: 'interface',
                        title: 'Interface',
                        keywords: [
                                'allow user location',
                                'allow voice interruption in call',
                                'allowuserlocation',
                                'allowvoiceinterruptionincall',
                                'always collapse codeblocks',
                                'always collapse code blocks',
                                'always expand details',
                                'always on web search',
                                'always play notification sound',
                                'alwayscollapsecodeblocks',
                                'alwaysexpanddetails',
                                'alwaysonwebsearch',
                                'alwaysplaynotificationsound',
                                'android',
                                'auto chat tags',
                                'auto copy response to clipboard',
                                'auto title',
                                'autochattags',
                                'autocopyresponsetoclipboard',
                                'autotitle',
                                'beta',
                                'call',
                                'chat background image',
                                'chat bubble ui',
                                'chat direction',
                                'chat tags autogen',
                                'chat tags autogeneration',
                                'chat ui',
                                'chatbackgroundimage',
                                'chatbubbleui',
                                'chatdirection',
                                'chat tags autogeneration',
                                'chattagsautogeneration',
                                'chatui',
                                'copy formatted text',
                                'copyformattedtext',
                                'default model',
                                'defaultmodel',
                                'design',
                                'detect artifacts automatically',
                                'detectartifactsautomatically',
                                'display emoji in call',
                                'display username',
                                'displayemojiincall',
                                'displayusername',
                                'enter key behavior',
                                'enterkeybehavior',
                                'expand mode',
                                'expandmode',
                                'file',
                                'followup autogeneration',
                                'followupautogeneration',
                                'fullscreen',
                                'fullwidthmode',
                                'full width mode',
                                'haptic feedback',
                                'hapticfeedback',
                                'high contrast mode',
                                'highcontrastmode',
                                'iframe sandbox allow forms',
                                'iframe sandbox allow same origin',
                                'iframesandboxallowforms',
                                'iframesandboxallowsameorigin',
                                'imagecompression',
                                'image compression',
                                'imagemaxcompressionsize',
                                'image max compression size',
                                'interface customization',
                                'interface options',
                                'interfacecustomization',
                                'interfaceoptions',
                                'landing page mode',
                                'landingpagemode',
                                'layout',
                                'left to right',
                                'left-to-right',
                                'lefttoright',
                                'ltr',
                                'paste large text as file',
                                'pastelargetextasfile',
                                'reset background',
                                'resetbackground',
                                'response auto copy',
                                'responseautocopy',
                                'rich text input for chat',
                                'richtextinputforchat',
                                'right to left',
                                'right-to-left',
                                'righttoleft',
                                'rtl',
                                'scroll behavior',
                                'scroll on branch change',
                                'scrollbehavior',
                                'scrollonbranchchange',
                                'select model',
                                'selectmodel',
                                'settings',
                                'show username',
                                'showusername',
                                'stream large chunks',
                                'streamlargechunks',
                                'stylized pdf export',
                                'stylizedpdfexport',
                                'title autogeneration',
                                'titleautogeneration',
                                'toast notifications for new updates',
                                'toastnotificationsfornewupdates',
                                'upload background',
                                'uploadbackground',
                                'user interface',
                                'user location access',
                                'userinterface',
                                'userlocationaccess',
                                'vibration',
                                'voice control',
                                'voicecontrol',
                                'widescreen mode',
                                'widescreenmode',
                                'whatsnew',
                                'whats new',
                                'websearchinchat',
                                'web search in chat'
                        ]
                },
                {
                        id: 'connections',
                        title: 'Connections',
                        keywords: [
                                'addconnection',
                                'add connection',
                                'manageconnections',
                                'manage connections',
                                'manage direct connections',
                                'managedirectconnections',
                                'settings'
                        ]
                },
                {
                        id: 'tools',
                        title: 'Integrations',
                        keywords: [
                                'addconnection',
                                'add connection',
                                'integrations',
                                'managetools',
                                'manage tools',
                                'manage tool servers',
                                'managetoolservers',
                                'open terminal',
                                'openterminal',
                                'terminal',
                                'settings'
                        ]
                },

                {
                        id: 'personalization',
                        title: 'Personalization',
                        keywords: [
                                'account preferences',
                                'account settings',
                                'accountpreferences',
                                'accountsettings',
                                'custom settings',
                                'customsettings',
                                'experimental',
                                'memories',
                                'memory',
                                'personalization',
                                'personalize',
                                'personal settings',
                                'personalsettings',
                                'profile',
                                'user preferences',
                                'userpreferences'
                        ]
                },
                {
                        id: 'data_controls',
                        title: 'Data Controls',
                        keywords: [
                                'archive all chats',
                                'archive chats',
                                'archiveallchats',
                                'archivechats',
                                'archived chats',
                                'archivedchats',
                                'chat activity',
                                'chat history',
                                'chat settings',
                                'chatactivity',
                                'chathistory',
                                'chatsettings',
                                'conversation activity',
                                'conversation history',
                                'conversationactivity',
                                'conversationhistory',
                                'conversations',
                                'convos',
                                'delete all chats',
                                'delete chats',
                                'deleteallchats',
                                'deletechats',
                                'export chats',
                                'exportchats',
                                'import chats',
                                'importchats',
                                'message activity',
                                'message archive',
                                'message history',
                                'messagearchive',
                                'messagehistory'
                        ]
                },
                {
                        id: 'account',
                        title: 'Account',
                        keywords: [
                                'account preferences',
                                'account settings',
                                'accountpreferences',
                                'accountsettings',
                                'api keys',
                                'apikeys',
                                'change password',
                                'changepassword',
                                'jwt token',
                                'jwttoken',
                                'login',
                                'new password',
                                'newpassword',
                                'notification webhook url',
                                'notificationwebhookurl',
                                'personal settings',
                                'personalsettings',
                                'privacy settings',
                                'privacysettings',
                                'profileavatar',
                                'profile avatar',
                                'profile details',
                                'profile image',
                                'profile picture',
                                'profiledetails',
                                'profileimage',
                                'profilepicture',
                                'security settings',
                                'securitysettings',
                                'update account',
                                'update password',
                                'updateaccount',
                                'updatepassword',
                                'user account',
                                'user data',
                                'user preferences',
                                'user profile',
                                'useraccount',
                                'userdata',
                                'username',
                                'userpreferences',
                                'userprofile',
                                'webhook url',
                                'webhookurl'
                        ]
                },
                {
                        id: 'applications',
                        title: 'Applications',
                        keywords: [
                                'applications',
                                'apps',
                                'huggingface',
                                'hugging face',
                                'hf token',
                                'hftoken',
                                'hf_token',
                                'api token',
                                'model hub'
                        ]
                }
        ];

        let availableSettings = [];
        let filteredSettings = [];

        let search = '';
        let searchDebounceTimeout;

        const getAvailableSettings = () => {
                return allSettings.filter((tab) => {
                        if (tab.id === 'connections') {
                                return $config?.features?.enable_direct_connections;
                        }

                        if (tab.id === 'tools') {
                                return (
                                        $user?.role === 'admin' ||
                                        ($user?.role === 'user' && $user?.permissions?.features?.direct_tool_servers)
                                );
                        }

                        if (tab.id === 'interface') {
                                return $user?.role === 'admin' || ($user?.permissions?.settings?.interface ?? true);
                        }

                        if (tab.id === 'personalization') {
                                return (
                                        $config?.features?.enable_memories &&
                                        ($user?.role === 'admin' || ($user?.permissions?.features?.memories ?? true))
                                );
                        }

                        return true;
                });
        };

        const setFilteredSettings = () => {
                filteredSettings = availableSettings
                        .filter((tab) => {
                                return (
                                        search === '' ||
                                        tab.title.toLowerCase().includes(search.toLowerCase().trim()) ||
                                        tab.keywords.some((keyword) => keyword.includes(search.toLowerCase().trim()))
                                );
                        })
                        .map((tab) => tab.id);

                if (filteredSettings.length > 0 && !filteredSettings.includes(selectedTab)) {
                        selectedTab = filteredSettings[0];
                }
        };

        const searchDebounceHandler = () => {
                if (searchDebounceTimeout) {
                        clearTimeout(searchDebounceTimeout);
                }

                searchDebounceTimeout = setTimeout(() => {
                        setFilteredSettings();
                }, 100);
        };

        const saveSettings = async (updated) => {
                console.log(updated);
                await settings.set({ ...$settings, ...updated });
                await models.set(await getModels());
                await updateUserSettings(localStorage.token, { ui: $settings });
        };

        const getModels = async () => {
                return await _getModels(
                        localStorage.token,
                        $config?.features?.enable_direct_connections ? ($settings?.directConnections ?? null) : null,
                        false,
                        true
                );
        };

        let selectedTab = 'general';

        $: if ($mobile && $showArchivedChats) {
                show = true;
                selectedTab = 'archived_chats';
                showArchivedChats.set(false);
        }

        // Function to handle sideways scrolling
        const scrollHandler = (event) => {
                const settingsTabsContainer = document.getElementById('settings-tabs-container');
                if (settingsTabsContainer) {
                        event.preventDefault(); // Prevent default vertical scrolling
                        settingsTabsContainer.scrollLeft += event.deltaY; // Scroll sideways
                }
        };

        const addScrollListener = async () => {
                await tick();
                const settingsTabsContainer = document.getElementById('settings-tabs-container');
                if (settingsTabsContainer) {
                        settingsTabsContainer.addEventListener('wheel', scrollHandler);
                }
        };

        const removeScrollListener = async () => {
                await tick();
                const settingsTabsContainer = document.getElementById('settings-tabs-container');
                if (settingsTabsContainer) {
                        settingsTabsContainer.removeEventListener('wheel', scrollHandler);
                }
        };

        onMount(() => {
                availableSettings = getAvailableSettings();
                setFilteredSettings();

                config.subscribe((configData) => {
                        availableSettings = getAvailableSettings();
                        setFilteredSettings();
                });
        });
</script>

{#if $mobile}
<MobileSettingsDrawer bind:show bind:selectedTab {getModels} {saveSettings} />
{:else}
<Modal
        size="lg"
        bind:show
        className="bg-[#f9f9f9] dark:bg-[#141414] rounded-[1.5rem] overflow-hidden"
>
        <div
                class="font-inter flex text-gray-700 dark:text-gray-100 h-[560px] max-h-[calc(100dvh-4rem)] overflow-hidden"
        >
                <!-- sidebar -->
                <div
                        role="tablist"
                        id="settings-tabs-container"
                        class="tabs w-[200px] flex-shrink-0 flex flex-col py-4 px-2 border-r border-gray-100 dark:border-zinc-800"
                >
                        <div class="px-3 mb-4">
                                <span class="text-[16px] font-normal text-gray-900 dark:text-white"
                                        >{$i18n.t('Settings')}</span
                                >
                        </div>
                        <nav class="flex flex-col gap-0.5 flex-1 overflow-y-auto">
                                {#if filteredSettings.length > 0}
                                        {#each filteredSettings as tabId (tabId)}
                                                {#if tabId === 'general'}
                                                        <button
                                                                role="tab"
                                                                aria-controls="tab-general"
                                                                aria-selected={selectedTab === 'general'}
                                                                class={tabClass('general')}
                                                                on:click={() => {
                                                                        selectedTab = 'general';
                                                                }}
                                                        >
                                                                <div class="opacity-70"><GeneralSettingsIcon className="w-[18px] h-[18px]" /></div>
                                                                <span>{$i18n.t('General')}</span>
                                                        </button>
                                                {:else if tabId === 'interface'}
                                                        <button
                                                                role="tab"
                                                                aria-controls="tab-interface"
                                                                aria-selected={selectedTab === 'interface'}
                                                                class={tabClass('interface')}
                                                                on:click={() => {
                                                                        selectedTab = 'interface';
                                                                }}
                                                        >
                                                                <div class="opacity-70"><InterfaceIcon className="w-[18px] h-[18px]" /></div>
                                                                <span>{$i18n.t('Interface')}</span>
                                                        </button>
                                                {:else if tabId === 'connections'}
                                                        {#if $user?.role === 'admin' || ($user?.role === 'user' && $config?.features?.enable_direct_connections)}
                                                                <button
                                                                        role="tab"
                                                                        aria-controls="tab-connections"
                                                                        aria-selected={selectedTab === 'connections'}
                                                                        class={tabClass('connections')}
                                                                        on:click={() => {
                                                                                selectedTab = 'connections';
                                                                        }}
                                                                >
                                                                        <div class="opacity-70"><Link strokeWidth="2" /></div>
                                                                        <span>{$i18n.t('Connections')}</span>
                                                                </button>
                                                        {/if}
                                                {:else if tabId === 'tools'}
                                                        {#if $user?.role === 'admin' || ($user?.role === 'user' && $user?.permissions?.features?.direct_tool_servers)}
                                                                <button
                                                                        role="tab"
                                                                        aria-controls="tab-tools"
                                                                        aria-selected={selectedTab === 'tools'}
                                                                        class={tabClass('tools')}
                                                                        on:click={() => {
                                                                                selectedTab = 'tools';
                                                                        }}
                                                                >
                                                                        <div class="opacity-70"><IntegrationsIcon className="w-[18px] h-[18px]" /></div>
                                                                        <span>{$i18n.t('Integrations')}</span>
                                                                </button>
                                                        {/if}
                                                {:else if tabId === 'personalization'}
                                                        <button
                                                                role="tab"
                                                                aria-controls="tab-personalization"
                                                                aria-selected={selectedTab === 'personalization'}
                                                                class={tabClass('personalization')}
                                                                on:click={() => {
                                                                        selectedTab = 'personalization';
                                                                }}
                                                        >
                                                                <div class="opacity-70"><Face strokeWidth="2" /></div>
                                                                <span>{$i18n.t('Personalization')}</span>
                                                        </button>
                                                {:else if tabId === 'data_controls'}
                                                        <button
                                                                role="tab"
                                                                aria-controls="tab-data-controls"
                                                                aria-selected={selectedTab === 'data_controls'}
                                                                class={tabClass('data_controls')}
                                                                on:click={() => {
                                                                        selectedTab = 'data_controls';
                                                                }}
                                                        >
                                                                <div class="opacity-70"><DataControlsIcon className="w-[18px] h-[18px]" /></div>
                                                                <span class="whitespace-nowrap">{$i18n.t('Data Controls')}</span>
                                                        </button>
                                                {:else if tabId === 'account'}
                                                        <button
                                                                role="tab"
                                                                aria-controls="tab-account"
                                                                aria-selected={selectedTab === 'account'}
                                                                class={tabClass('account')}
                                                                on:click={() => {
                                                                        selectedTab = 'account';
                                                                }}
                                                        >
                                                                <div class="opacity-70"><AccountIcon className="w-[18px] h-[18px]" /></div>
                                                                <span>{$i18n.t('Account')}</span>
                                                        </button>
                                                {:else if tabId === 'applications'}
                                                        <button
                                                                role="tab"
                                                                aria-controls="tab-applications"
                                                                aria-selected={selectedTab === 'applications'}
                                                                class={tabClass('applications')}
                                                                on:click={() => {
                                                                        selectedTab = 'applications';
                                                                }}
                                                        >
                                                                <div class="opacity-70">
                                                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                                                                                <path d="M6.75 4.5C5.50736 4.5 4.5 5.50736 4.5 6.75C4.5 7.99264 5.50736 9 6.75 9C7.99264 9 9 7.99264 9 6.75C9 5.50736 7.99264 4.5 6.75 4.5ZM2.5 6.75C2.5 4.40279 4.40279 2.5 6.75 2.5C9.09721 2.5 11 4.40279 11 6.75C11 9.09721 9.09721 11 6.75 11C4.40279 11 2.5 9.09721 2.5 6.75Z" fill="currentColor"/>
                                                                                <path d="M17.25 4.5C16.0074 4.5 15 5.50736 15 6.75C15 7.99264 16.0074 9 17.25 9C18.4926 9 19.5 7.99264 19.5 6.75C19.5 5.50736 18.4926 4.5 17.25 4.5ZM13 6.75C13 4.40279 14.9028 2.5 17.25 2.5C19.5972 2.5 21.5 4.40279 21.5 6.75C21.5 9.09721 19.5972 11 17.25 11C14.9028 11 13 9.09721 13 6.75Z" fill="currentColor"/>
                                                                                <path d="M6.75 15C5.50736 15 4.5 16.0074 4.5 17.25C4.5 18.4926 5.50736 19.5 6.75 19.5C7.99264 19.5 9 18.4926 9 17.25C9 16.0074 7.99264 15 6.75 15ZM2.5 17.25C2.5 14.9028 4.40279 13 6.75 13C9.09721 13 11 14.9028 11 17.25C11 19.5972 9.09721 21.5 6.75 21.5C4.40279 21.5 2.5 19.5972 2.5 17.25Z" fill="currentColor"/>
                                                                                <path d="M17.25 15C16.0074 15 15 16.0074 15 17.25C15 18.4926 16.0074 19.5 17.25 19.5C18.4926 19.5 19.5 18.4926 19.5 17.25C19.5 16.0074 18.4926 15 17.25 15ZM13 17.25C13 14.9028 14.9028 13 17.25 13C19.5972 13 21.5 14.9028 21.5 17.25C21.5 19.5972 19.5972 21.5 17.25 21.5C14.9028 21.5 13 19.5972 13 17.25Z" fill="currentColor"/>
                                                                        </svg>
                                                                </div>
                                                                <span>{$i18n.t('Applications')}</span>
                                                        </button>
                                                {/if}
                                        {/each}
                                {:else}
                                        <div class="text-center text-gray-500 mt-4">
                                                {$i18n.t('No results found')}
                                        </div>
                                {/if}
                                {#if $user?.role === 'admin'}
                                        <a
                                                href="/admin/settings"
                                                draggable="false"
                                                class="mt-auto w-full outline-none flex items-center gap-3 px-3 py-2.5 rounded-full text-[14px] text-left transition-colors text-gray-600 dark:text-[#8A8A8D] hover:bg-[#f2f2f2] dark:hover:bg-[#272727] hover:text-gray-900 dark:hover:text-white"
                                                on:click={async (e) => {
                                                        e.preventDefault();
                                                        await goto('/admin/settings');
                                                        show = false;
                                                }}
                                        >
                                                <div class="opacity-70"><AdminSettingsIcon className="w-[18px] h-[18px]" /></div>
                                                <span>{$i18n.t('Admin Settings')}</span>
                                        </a>
                                {/if}
                        </nav>
                </div>

                <!-- content -->
                <div class="flex-1 flex flex-col bg-white dark:bg-[#141414] overflow-hidden">
                        <div class="px-7 pt-6 pb-3 flex items-center justify-between">
                                <div class="text-[17px] font-normal">{activeLabel}</div>
                                <button
                                        aria-label={$i18n.t('Close settings modal')}
                                        class="outline-none p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
                                        on:click={() => {
                                                show = false;
                                        }}
                                >
                                        <XMark className="w-6 h-6" />
                                </button>
                        </div>
                        <div class="h-px bg-gray-100 dark:bg-zinc-800 mx-4"></div>
                        <div class="flex-1 overflow-y-auto px-7 py-5" style="zoom: 1.15;">
                                {#if selectedTab === 'general'}
                                        <General
                                                {getModels}
                                                {saveSettings}
                                                on:save={() => {
                                                        toast.success($i18n.t('Settings saved successfully!'));
                                                }}
                                        />
                                {:else if selectedTab === 'interface'}
                                        <Interface
                                                {saveSettings}
                                                on:save={() => {
                                                        toast.success($i18n.t('Settings saved successfully!'));
                                                }}
                                        />
                                {:else if selectedTab === 'connections'}
                                        <Connections
                                                saveSettings={async (updated) => {
                                                        await saveSettings(updated);
                                                        toast.success($i18n.t('Settings saved successfully!'));
                                                }}
                                        />
                                {:else if selectedTab === 'tools'}
                                        <Integrations
                                                saveSettings={async (updated) => {
                                                        await saveSettings(updated);
                                                        toast.success($i18n.t('Settings saved successfully!'));
                                                }}
                                        />
                                {:else if selectedTab === 'personalization'}
                                        <Personalization
                                                {saveSettings}
                                                on:save={() => {
                                                        toast.success($i18n.t('Settings saved successfully!'));
                                                }}
                                        />
                                {:else if selectedTab === 'data_controls'}
                                        <DataControls {saveSettings} />
                                {:else if selectedTab === 'account'}
                                        <Account
                                                {saveSettings}
                                                saveHandler={() => {
                                                        toast.success($i18n.t('Settings saved successfully!'));
                                                }}
                                        />
                                {:else if selectedTab === 'about'}
                                        <About />
                                {:else if selectedTab === 'applications'}
                                        <Applications
                                                saveSettings={async (updated) => {
                                                        await saveSettings(updated);
                                                }}
                                        />
                                {/if}
                        </div>
                </div>
        </div>
</Modal>
{/if}

<style>
        input::-webkit-outer-spin-button,
        input::-webkit-inner-spin-button {
                /* display: none; <- Crashes Chrome on hover */
                -webkit-appearance: none;
                margin: 0; /* <-- Apparently some margin are still there even though it's hidden */
        }

        .tabs::-webkit-scrollbar {
                display: none; /* for Chrome, Safari and Opera */
        }

        .tabs {
                -ms-overflow-style: none; /* IE and Edge */
                scrollbar-width: none; /* Firefox */
        }

        input[type='number'] {
                appearance: textfield;
                -moz-appearance: textfield;
        }

</style>
