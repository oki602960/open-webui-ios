<script lang="ts">
	import { onMount, getContext } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { settings } from '$lib/stores';

	const i18n = getContext('i18n');

	export let saveSettings: Function;

	let hfToken = '';

	onMount(() => {
		hfToken = $settings?.hfToken ?? '';
	});

	const saveHandler = async () => {
		await saveSettings({ hfToken });
		toast.success($i18n.t('Settings saved successfully!'));
	};
</script>

<form
	id="tab-applications"
	class="flex flex-col h-full justify-between text-sm"
	on:submit|preventDefault={saveHandler}
>
	<div class="flex flex-col gap-6">
		<div class="flex flex-col gap-1">
			<div class="text-[13px] font-medium text-gray-500 dark:text-[#8A8A8D] uppercase tracking-wide mb-2">
				HuggingFace
			</div>
			<div class="flex flex-col gap-2">
				<label
					for="hf-token"
					class="text-[14px] text-gray-800 dark:text-gray-200 font-medium"
				>
					{$i18n.t('HF Token')}
				</label>
				<p class="text-[13px] text-gray-500 dark:text-[#8A8A8D] -mt-1">
					{$i18n.t('Your HuggingFace API token used to access gated models and private repositories.')}
				</p>
				<input
					id="hf-token"
					type="password"
					class="w-full rounded-lg px-3 py-2 text-sm bg-gray-50 dark:bg-[#1e1e1e] border border-gray-200 dark:border-zinc-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-[#555] outline-none focus:ring-2 focus:ring-blue-500 transition"
					placeholder="hf_..."
					bind:value={hfToken}
					autocomplete="off"
					spellcheck="false"
				/>
			</div>
		</div>
	</div>

	<div class="flex justify-end pt-4">
		<button
			type="submit"
			class="px-4 py-2 rounded-lg bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-sm font-medium hover:opacity-90 transition"
		>
			{$i18n.t('Save')}
		</button>
	</div>
</form>
