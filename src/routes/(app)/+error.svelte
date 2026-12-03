<script lang="ts">
	import { page } from '$app/state';
	import Button from '#lib/ui/Button.svelte';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import { searchDialog } from '#lib/ui/search.svelte.ts';
	import { suggestPage } from './[...path=page]/suggest.ts';

	const missing = $derived(page.status === 404);
	const title = $derived(missing ? 'Page not found' : 'Something went wrong');
	const meta = $derived(
		missing ? 'There is no page at this address.' : "This page couldn't be loaded."
	);
	const suggestion = $derived.by(() => {
		if (!missing || page.route.id !== '/(app)/[...path=page]') return null;
		const found = suggestPage(page.url.pathname);
		return found && found.href !== page.url.pathname ? found : null;
	});
</script>

<svelte:head>
	<title>{title} - PitStop</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<PageHeader {title} {meta}>
	{#snippet actions()}
		{#if missing}
			<Button icon="search" onclick={() => (searchDialog.open = true)}>
				Search teams and events
			</Button>
		{:else}
			<Button onclick={() => location.reload()}>Try again</Button>
		{/if}
		<Button variant="secondary" href="/">Home</Button>
	{/snippet}
</PageHeader>

{#if suggestion}
	<p class="suggest">
		Looking for <a href={suggestion.href}>{suggestion.label}</a>?
	</p>
{/if}

<style>
	.suggest {
		font-size: 16px;
	}
</style>
