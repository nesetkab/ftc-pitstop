<script lang="ts" module>
	import type { IconName } from './Icon.svelte';

	export type Tab = { href: string; label: string; icon?: IconName };
</script>

<script lang="ts">
	import { page } from '$app/state';
	import Icon from './Icon.svelte';

	interface Props {
		tabs: Tab[];
		current?: string;
		label?: string;
	}

	let { tabs, current, label = 'Sections' }: Props = $props();

	let nav = $state<HTMLElement>();
	let more = $state({ start: false, end: false, overflow: false });

	function pathOf(href: string) {
		const path = href.split(/[?#]/)[0];
		return path.length > 1 ? path.replace(/\/+$/, '') : path;
	}

	function measure() {
		if (!nav) return;
		const last = nav.lastElementChild as HTMLElement | null;
		const overflow =
			!!last &&
			nav.scrollWidth > nav.clientWidth &&
			last.offsetLeft + last.offsetWidth > nav.clientWidth - 2;
		const max = nav.scrollWidth - nav.clientWidth;
		more = {
			start: overflow && nav.scrollLeft > 1,
			end: overflow && nav.scrollLeft < max - 1,
			overflow
		};
	}

	function nudge(direction: 1 | -1) {
		nav?.scrollBy({ left: direction * nav.clientWidth * 0.6, behavior: 'smooth' });
	}

	const active = $derived(pathOf(current ?? page.url.pathname));

	const EDGE = 32;
	const END = 48;

	function reveal(view: HTMLElement, tab: HTMLElement) {
		const room = view.clientWidth - END;
		const need = tab.offsetLeft + tab.offsetWidth - room;
		if (need <= 0) {
			view.scrollLeft = 0;
			return;
		}
		const links = [...view.querySelectorAll<HTMLElement>('a')];
		const before = links.slice(0, links.indexOf(tab) + 1);
		const first = before.find((link) => link.offsetLeft - EDGE >= need) ?? tab;
		view.scrollLeft = first.offsetLeft - EDGE;
	}

	$effect(() => {
		if (!nav || !active) return;
		const tab = nav.querySelector<HTMLElement>('[aria-current="page"]');
		if (tab && nav.scrollWidth > nav.clientWidth) reveal(nav, tab);
		measure();
	});

	$effect(() => {
		if (!nav || typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(measure);
		observer.observe(nav);
		return () => observer.disconnect();
	});
</script>

<svelte:window onresize={measure} />

{#snippet chevron(direction: 1 | -1)}
	<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
		<path d={direction === 1 ? 'M5.5 3.5 9 7l-3.5 3.5' : 'M8.5 3.5 5 7l3.5 3.5'} />
	</svg>
{/snippet}

<div
	class={['tab-row', { overflows: more.overflow, 'more-start': more.start, 'more-end': more.end }]}
>
	<nav class="tabs" aria-label={label} bind:this={nav} onscroll={measure}>
		{#each tabs as tab (tab.href)}
			<a href={tab.href} aria-current={pathOf(tab.href) === active ? 'page' : undefined}>
				{#if tab.icon}<Icon name={tab.icon} size={14} />{/if}{tab.label}
			</a>
		{/each}
	</nav>
	{#if more.start}
		<button
			type="button"
			class="nudge start"
			tabindex="-1"
			aria-label="Scroll {label.toLowerCase()} back"
			onclick={() => nudge(-1)}>{@render chevron(-1)}</button
		>
	{/if}
	{#if more.end}
		<button
			type="button"
			class="nudge end"
			tabindex="-1"
			aria-label="Scroll {label.toLowerCase()} forward"
			onclick={() => nudge(1)}>{@render chevron(1)}</button
		>
	{/if}
</div>

<style>
	.tab-row {
		--fade: 44px;
		--fade-start: 32px;
		position: relative;
		border-bottom: 1px solid var(--line);
	}

	.tabs {
		position: relative;
		display: flex;
		gap: 24px;
		margin: -2px -2px 0;
		padding: 2px 2px 0;
		font-size: var(--fs-body);
		color: var(--text-2);
		overflow-x: auto;
		scrollbar-width: none;
	}

	.tabs::-webkit-scrollbar {
		display: none;
	}

	.tabs {
		--fade-s: 0px;
		--fade-e: 0px;
		padding-right: max(2px, var(--fade-e));
		mask-image: linear-gradient(
			to right,
			transparent,
			#000 var(--fade-s),
			#000 calc(100% - var(--fade-e)),
			transparent
		);
	}

	.overflows .tabs {
		--fade-e: var(--fade);
	}

	.more-start .tabs {
		--fade-s: var(--fade-start);
	}

	@supports (animation-timeline: scroll()) {
		.tabs {
			animation: end-fade linear both;
			animation-timeline: scroll(self inline);
		}

		@media (prefers-reduced-motion: no-preference) {
			.tabs {
				animation:
					end-fade linear both,
					start-fade linear both;
				animation-timeline: scroll(self inline), scroll(self inline);
			}
		}
	}

	@keyframes end-fade {
		from,
		to {
			--fade-e: var(--fade);
		}
	}

	@keyframes start-fade {
		0% {
			--fade-s: 0px;
		}

		10%,
		100% {
			--fade-s: var(--fade-start);
		}
	}

	@property --fade-s {
		syntax: '<length>';
		inherits: false;
		initial-value: 0px;
	}

	@property --fade-e {
		syntax: '<length>';
		inherits: false;
		initial-value: 0px;
	}

	a {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 9px 0 10px;
		text-decoration: none;
		white-space: nowrap;
		transition:
			color 150ms ease-out,
			box-shadow 150ms ease-out;
	}

	a:hover {
		color: var(--text);
	}

	a[aria-current='page'] {
		color: var(--text);
		font-weight: 500;
		box-shadow: inset 0 -2px 0 var(--accent);
	}

	a:focus-visible {
		outline-offset: -2px;
		border-radius: 2px;
	}

	.nudge {
		position: absolute;
		top: 0;
		bottom: 1px;
		display: grid;
		place-items: center;
		width: 32px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--text-2);
		cursor: pointer;
	}

	.nudge:hover {
		color: var(--text);
	}

	.nudge.start {
		left: -6px;
		justify-items: start;
		background: linear-gradient(to right, var(--bg) 60%, transparent);
	}

	.nudge.end {
		right: -6px;
		justify-items: end;
		background: linear-gradient(to left, var(--bg) 60%, transparent);
	}

	svg {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	@media (max-width: 600px) {
		.tabs {
			flex-wrap: wrap;
			gap: 0 20px;
			padding-right: 2px;
			overflow: visible;
			mask-image: none;
			animation: none;
		}
	}
</style>
