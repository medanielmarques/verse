import type { AlbumArt } from "#/lib/album-art";
import { hexToRgb, type Rgb, rgbToHex } from "#/lib/palette";

export const FONT_STACKS = {
	serif: '"Fraunces Variable", Georgia, "Times New Roman", serif',
	sans: '"Inter Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
	display:
		'"Bebas Neue", "Inter Variable", ui-sans-serif, system-ui, sans-serif',
} as const;

export type CardFont = keyof typeof FONT_STACKS;

export const CARD_STYLE_IDS = [
	"paper",
	"ink",
	"album",
	"tint",
	"poster",
] as const;
export type CardStyleId = (typeof CARD_STYLE_IDS)[number];

export interface CardStyle {
	id: CardStyleId;
	name: string;
	font: CardFont;
	align: "left" | "center";
	weight: number;
	uppercase?: boolean;
	/** Multiplies the auto-fit size: condensed display fonts can go larger. */
	scale?: number;
	lineHeight: number;
	/** Static colors; album based styles compute theirs from the cover. */
	background?: string;
	text?: string;
	usesArt?: boolean;
}

export const CARD_STYLES: CardStyle[] = [
	{
		id: "paper",
		name: "Paper",
		font: "serif",
		align: "left",
		weight: 420,
		lineHeight: 1.18,
		background: "#F4EFE6",
		text: "#1F1B16",
	},
	{
		id: "ink",
		name: "Ink",
		font: "sans",
		align: "left",
		weight: 650,
		lineHeight: 1.12,
		background: "#111111",
		text: "#F5F5F4",
	},
	{
		id: "album",
		name: "Album",
		font: "sans",
		align: "center",
		weight: 650,
		lineHeight: 1.14,
		usesArt: true,
	},
	{
		id: "tint",
		name: "Tint",
		font: "serif",
		align: "center",
		weight: 480,
		lineHeight: 1.16,
		usesArt: true,
	},
	{
		id: "poster",
		name: "Poster",
		font: "display",
		align: "left",
		weight: 400,
		uppercase: true,
		scale: 1.3,
		lineHeight: 0.98,
		background: "#E8432D",
		text: "#FFF6EA",
	},
];

export const CARD_FORMATS = {
	square: {
		id: "square",
		name: "Square",
		ratio: "1:1",
		width: 1080,
		height: 1080,
	},
	portrait: {
		id: "portrait",
		name: "Post",
		ratio: "4:5",
		width: 1080,
		height: 1350,
	},
	story: {
		id: "story",
		name: "Story",
		ratio: "9:16",
		width: 1080,
		height: 1920,
	},
} as const;

export type CardFormatId = keyof typeof CARD_FORMATS;
export const CARD_FORMAT_IDS = Object.keys(CARD_FORMATS) as [
	CardFormatId,
	...CardFormatId[],
];

export const CARD_BLURS = ["soft", "strong"] as const;
export type CardBlur = (typeof CARD_BLURS)[number];

/** Choices that only apply to some styles. */
export interface LookOptions {
	/** Album style: how much of the cover stays recognizable. */
	blur?: CardBlur;
	/** Tint style: hex color picked from the cover, without the "#". */
	color?: string | null;
}

/** Maps style names used by older share links to the current ones. */
const LEGACY_STYLES: Record<string, CardStyleId> = {
	minimal: "paper",
	tweet: "paper",
	spotify: "album",
	poster: "poster",
};

export function getCardStyle(id: string | null | undefined): CardStyle {
	const resolved = LEGACY_STYLES[id ?? ""] ?? id;
	return CARD_STYLES.find((style) => style.id === resolved) ?? CARD_STYLES[0];
}

export interface CardLook {
	background: string;
	text: string;
	muted: string;
	/** Album art drawn behind a dark scrim. */
	backdrop?: string;
	/** Scrim opacity at the top and bottom of the backdrop. */
	scrim?: [number, number];
}

function toHex(color: Rgb) {
	return `#${rgbToHex(color)}`;
}

function luminance([r, g, b]: Rgb) {
	const channel = (v: number) => {
		const c = v / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function mix(a: Rgb, b: Rgb, amount: number): Rgb {
	return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * amount) as Rgb;
}

function withAlpha(hex: string, alpha: number) {
	const value = Math.round(alpha * 255)
		.toString(16)
		.padStart(2, "0");
	return `${hex}${value}`;
}

/** Turns a cover color into a calm background with readable text. */
export function tintFromColor(color: Rgb | null): CardLook {
	const base: Rgb = color ?? [196, 180, 160];
	// Pull the color toward a soft mid tone so neon covers stay legible.
	const soft =
		luminance(base) > 0.5
			? mix(base, [255, 255, 255], 0.35)
			: mix(base, [20, 20, 20], 0.15);
	const background = toHex(soft);
	const dark = luminance(soft) > 0.24;
	const text = dark ? toHex(mix(soft, [0, 0, 0], 0.82)) : "#FFFFFF";
	return { background, text, muted: withAlpha(text, 0.72) };
}

/** Darkens bright covers more, so white text stays readable on them. */
export function scrimFor(brightness: number): [number, number] {
	const needed = brightness > 0 ? 1 - 0.42 / brightness : 0;
	return [Math.max(0.38, needed), Math.max(0.55, needed)];
}

export function resolveLook(
	style: CardStyle,
	art: AlbumArt | null,
	{ blur = "soft", color }: LookOptions = {},
): CardLook {
	if (style.id === "album") {
		return {
			background: "#1C1917",
			text: "#FFFFFF",
			muted: "#FFFFFFB8",
			backdrop: art?.blurred[blur],
			scrim: scrimFor(art?.brightness ?? 0),
		};
	}
	if (style.id === "tint")
		return tintFromColor(hexToRgb(color) ?? art?.color ?? null);
	const text = style.text ?? "#111111";
	return {
		background: style.background ?? "#FFFFFF",
		text,
		muted: withAlpha(text, 0.68),
	};
}
