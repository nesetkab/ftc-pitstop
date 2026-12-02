<script lang="ts">
	import Brand from '#lib/ui/Brand.svelte';
	import FirstMark from './FirstMark.svelte';
	import type { TeamBanner } from './team-view.ts';

	interface Props {
		banners: TeamBanner[];
	}

	let { banners }: Props = $props();
</script>

<ul class="banners" aria-label="Banners">
	{#each banners as banner, index (index)}
		<li>
			<svelte:element
				this={banner.code ? 'a' : 'div'}
				class="banner"
				href={banner.code ? `/events/${banner.code}` : undefined}
			>
				<span class="mark"><FirstMark /></span>
				<span class={['award', { long: banner.award.length > 18 }]}>
					<span>{banner.award}</span>
				</span>
				<span class={['event', { long: banner.event.length >= 30 }]}>
					<span>{banner.season} <Brand text={banner.event} /></span>
				</span>
			</svelte:element>
		</li>
	{/each}
</ul>

<style>
	.banners {
		--banner: #bf4f00;
		--banner-hover: #a84500;
		display: flex;
		flex-wrap: wrap;
		gap: 15px 4px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		container-type: inline-size;
		width: 140px;
		filter: drop-shadow(0 5px 5px rgb(0 0 0 / 0.1));
	}

	.banner {
		display: flex;
		flex-direction: column;
		align-items: center;
		aspect-ratio: 140 / 195;
		padding: 5.714cqw 5.714cqw 0;
		background: var(--banner);
		color: #ffffff;
		font-size: 10cqw;
		line-height: 1.2;
		text-align: center;
		text-decoration: none;
		text-transform: uppercase;
		clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 87.18%, 0 100%);
	}

	a.banner:hover {
		background: var(--banner-hover);
	}

	li:has(a:focus-visible) {
		outline: 2px solid var(--text);
		outline-offset: 3px;
	}

	a.banner:focus-visible {
		outline: none;
	}

	.mark {
		flex: none;
		width: 53.57cqw;
		height: 32.14cqw;
		margin-block: 7.143cqw;
	}

	.award,
	.event {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		overflow: hidden;
	}

	.award {
		height: 25cqw;
		margin-block: 2.143cqw;
		font-weight: 800;
		font-style: italic;
	}

	.award.long {
		font-size: 8.5cqw;
	}

	.event {
		height: 35.71cqw;
		font-size: 8.5cqw;
		font-weight: 500;
		line-height: 1.3;
	}

	.event.long {
		font-size: 7.5cqw;
		line-height: 1.1;
	}

	.award > span,
	.event > span {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		overflow-wrap: break-word;
	}

	@media (max-width: 600px) {
		li {
			width: calc((100% - 8px) / 3);
		}
	}
</style>
