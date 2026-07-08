<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { onMount, getContext } from 'svelte';

	import { user, config, settings } from '$lib/stores';
	import { updateUserProfile, createAPIKey, getAPIKey, getSessionUser } from '$lib/apis/auths';
	import { WEBUI_BASE_URL } from '$lib/constants';

	import UpdatePassword from './Account/UpdatePassword.svelte';
	import UserAvatar from '$lib/components/common/UserAvatar.svelte';
	import { copyToClipboard } from '$lib/utils';
	import Plus from '$lib/components/icons/Plus.svelte';
	import Tooltip from '$lib/components/common/Tooltip.svelte';
	import SensitiveInput from '$lib/components/common/SensitiveInput.svelte';

	const i18n = getContext('i18n');

	export let saveHandler: Function;
	export let saveSettings: Function;

	let loaded = false;

	let name = $user?.name ?? '';
	let webhookUrl = '';
	let showAPIKeys = false;

	let JWTTokenCopied = false;

	let APIKey = '';
	let APIKeyCopied = false;
	let profileImageInputElement: HTMLInputElement;

	let autoSaveTimeout: ReturnType<typeof setTimeout> | null = null;

	const submitHandler = async () => {
		if (webhookUrl !== $settings?.notifications?.webhook_url) {
			saveSettings({
				notifications: {
					...$settings.notifications,
					webhook_url: webhookUrl
				}
			});
		}

		const updatedUser = await updateUserProfile(localStorage.token, {
			name: name
		}).catch((error) => {
			toast.error(`${error}`);
		});

		if (updatedUser) {
			const sessionUser = await getSessionUser(localStorage.token).catch((error) => {
				toast.error(`${error}`);
				return null;
			});

			await user.set(sessionUser);
			return true;
		}
		return false;
	};

	const autoSave = () => {
		if (!loaded) return;
		if (autoSaveTimeout) clearTimeout(autoSaveTimeout);
		autoSaveTimeout = setTimeout(() => {
			submitHandler();
		}, 800);
	};

	$: if (loaded) {
		name;
		webhookUrl;
		autoSave();
	}

	const createAPIKeyHandler = async () => {
		APIKey = await createAPIKey(localStorage.token);
		if (APIKey) {
			toast.success($i18n.t('API Key created.'));
		} else {
			toast.error($i18n.t('Failed to create API Key.'));
		}
	};

	onMount(async () => {
		const user = await getSessionUser(localStorage.token).catch((error) => {
			toast.error(`${error}`);
			return null;
		});

		if (user) {
			name = user?.name ?? '';
		}

		webhookUrl = $settings?.notifications?.webhook_url ?? '';

		if (
			user &&
			($config?.features?.enable_api_keys ?? true) &&
			(user?.role === 'admin' || (user?.permissions?.features?.api_keys ?? false))
		) {
			APIKey = await getAPIKey(localStorage.token).catch((error) => {
				console.log(error);
				return '';
			});
		}

		loaded = true;
	});
</script>

<div id="tab-account" class="flex flex-col h-full justify-between text-sm">
	<div class="overflow-y-scroll max-h-[28rem] md:max-h-full">
		<div class="space-y-1">
			<div>
				<div class="text-base font-medium">{$i18n.t('Your Account')}</div>
				<div class="text-xs text-gray-500 mt-0.5">
					{$i18n.t('Manage your account information.')}
				</div>
			</div>

			<div class="flex items-center gap-4 my-4">
				<div class="shrink-0">
					<UserAvatar name={$user?.name ?? name} className="size-14" />
				</div>
				<div class="flex-1 min-w-0">
					<div class="text-sm font-medium truncate">{$user?.name ?? name}</div>
					<div class="text-xs text-gray-500 truncate">{$user?.email ?? ''}</div>
				</div>
			</div>

			<hr class="border-gray-100 dark:border-gray-800 my-3" />

			<div class="flex w-full items-center justify-between py-1.5">
				<div class="text-xs font-normal shrink-0">{$i18n.t('Name')}</div>
				<input
					class="text-xs text-right text-gray-500 dark:text-gray-400 bg-transparent outline-none w-full max-w-[60%] truncate"
					type="text"
					bind:value={name}
					aria-label={$i18n.t('Name')}
					placeholder={$i18n.t('Enter your name')}
				/>
			</div>

			<hr class="border-gray-100 dark:border-gray-800" />

			<div class="flex w-full items-center justify-between py-1.5">
				<div class="text-xs font-normal shrink-0">{$i18n.t('Email')}</div>
				<span class="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[60%]">
					{$user?.email ?? ''}
				</span>
			</div>
		</div>

		{#if $config?.features?.enable_user_webhooks}
			<hr class="border-gray-100 dark:border-gray-800 my-3" />
			<div class="flex w-full items-center justify-between py-1.5">
				<div class="text-xs font-normal shrink-0">{$i18n.t('Notification Webhook')}</div>
				<input
					class="text-xs text-right text-gray-500 dark:text-gray-400 bg-transparent outline-none w-full max-w-[60%] truncate"
					type="url"
					placeholder={$i18n.t('Enter your webhook URL')}
					aria-label={$i18n.t('Notification Webhook')}
					bind:value={webhookUrl}
				/>
			</div>
		{/if}

		<hr class="border-gray-50 dark:border-gray-850/30 my-4" />

		{#if $config?.features.enable_login_form && $config?.features.enable_password_change_form}
			<div class="mt-2">
				<UpdatePassword />
			</div>
		{/if}
	</div>
</div>
