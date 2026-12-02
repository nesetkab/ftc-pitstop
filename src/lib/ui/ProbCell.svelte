<script lang="ts">
	import { pct } from '#lib/format/pct.ts';

	interface Props {
		p: number | null | undefined;
		class?: string;
	}

	let { p, class: className }: Props = $props();
</script>

<td class={className}>{pct(p)}</td>
