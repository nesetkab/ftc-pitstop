<script lang="ts">
	import { onMount } from 'svelte';
	import { follows, readFollows } from '#lib/components/follow/follow.svelte.ts';
	import { SEASON_NAME } from '#lib/seo.ts';
	import { dismissHint, INTRO_HINT, readHints, showIntro } from '#lib/ui/hints.ts';
	import Button from '#lib/ui/Button.svelte';

	let mounted = $state(false);
	let hidden = $state(false);

	const visible = $derived(!mounted || !hidden);

	onMount(() => {
		const followed = readFollows();
		if (followed.length > 0) hide();
		else hidden = !showIntro(readHints(), followed);
		mounted = true;
	});

	$effect(() => {
		if (follows.teams.length > 0) hide();
	});

	function hide() {
		dismissHint(INTRO_HINT);
		hidden = true;
	}
</script>

{#if visible}
	<section class="intro" aria-labelledby="intro-title">
		<h2 class="visually-hidden" id="intro-title">What PitStop does</h2>
		<div class="text">
			<p class="lead">
				Live FTC results, rankings and aOPR for the <span class="season">{SEASON_NAME}</span> season.
			</p>
			<p class="sub">
				PitStop also has a <a href="#pit">pit display</a> for your TV, a shared
				<a href="/w">team workspace</a> with a pick list, an
				<a href="/advancement">advancement tracker</a> and a
				<a href="/events/strength">strength rating</a> for every event.
			</p>
		</div>
		<Button variant="secondary" class="hide" onclick={hide}>Hide</Button>
	</section>
{/if}

<style>
	.intro {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 16px 40px;
		padding-bottom: var(--space-section);
		border-bottom: 1px solid var(--line);
	}

	:global(:root[data-returning]) .intro {
		display: none;
	}

	.text {
		max-width: 700px;
	}

	.lead {
		font-size: 26px;
		font-weight: 600;
		line-height: 1.22;
		letter-spacing: -0.015em;
		text-wrap: balance;
	}

	.season {
		white-space: nowrap;
	}

	.sub {
		margin-top: 10px;
		font-size: 16px;
		line-height: 1.5;
		color: var(--text-2);
		text-wrap: pretty;
	}

	a {
		color: var(--text);
		text-underline-offset: 3px;
	}

	.intro :global(.hide) {
		flex: none;
	}

	@media (max-width: 600px) {
		.intro {
			flex-direction: column;
		}

		.lead {
			font-size: 22px;
		}

		.sub {
			font-size: 15px;
		}
	}
</style>
