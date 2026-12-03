import { initWasm, Resvg } from '@resvg/resvg-wasm';
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';
import satori, { init as initSatori } from 'satori/standalone';
import yogaWasm from 'satori/yoga.wasm';
import { OG_SIZE, type OgNode } from '#lib/server/og/cards.ts';
import { OG_FONTS } from '#lib/server/og/fonts.ts';

type SatoriElement = Parameters<typeof satori>[0];

let ready: Promise<unknown> | null = null;

function prepare(): Promise<unknown> {
	ready ??= Promise.all([initWasm(resvgWasm), initSatori(yogaWasm)]).catch((error: unknown) => {
		ready = null;
		throw error;
	});
	return ready;
}

function satoriChildren(node: OgNode) {
	const children = (node.props.children ?? []).map((child) =>
		child && typeof child === 'object' ? satoriTree(child) : child
	);
	const [only] = children;
	if (children.length === 0) return undefined;
	return children.length === 1 && typeof only === 'string' ? only : children;
}

function satoriTree(node: OgNode): SatoriElement {
	return { ...node, props: { ...node.props, children: satoriChildren(node) } } as SatoriElement;
}

export async function renderPng(node: OgNode): Promise<Uint8Array<ArrayBuffer>> {
	await prepare();
	const svg = await satori(satoriTree(node), {
		...OG_SIZE,
		fonts: OG_FONTS
	});
	const png = new Resvg(svg, { fitTo: { mode: 'width', value: OG_SIZE.width } }).render().asPng();
	return new Uint8Array(png);
}
