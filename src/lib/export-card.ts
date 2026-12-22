import bebasLatin from "@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff2?url";
import bebasLatinExt from "@fontsource/bebas-neue/files/bebas-neue-latin-ext-400-normal.woff2?url";
import frauncesLatinExt from "@fontsource-variable/fraunces/files/fraunces-latin-ext-wght-normal.woff2?url";
import frauncesLatin from "@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2?url";
import interLatinExt from "@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2?url";
import interLatin from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import { toBlob } from "html-to-image";

const LATIN =
	"U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const LATIN_EXT =
	"U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";

const FONT_FILES = [
	{
		family: "Inter Variable",
		weight: "100 900",
		url: interLatin,
		range: LATIN,
	},
	{
		family: "Inter Variable",
		weight: "100 900",
		url: interLatinExt,
		range: LATIN_EXT,
	},
	{
		family: "Fraunces Variable",
		weight: "100 900",
		url: frauncesLatin,
		range: LATIN,
	},
	{
		family: "Fraunces Variable",
		weight: "100 900",
		url: frauncesLatinExt,
		range: LATIN_EXT,
	},
	{ family: "Bebas Neue", weight: "400", url: bebasLatin, range: LATIN },
	{ family: "Bebas Neue", weight: "400", url: bebasLatinExt, range: LATIN_EXT },
];

let fontCss: Promise<string> | null = null;

async function toDataUrl(url: string) {
	const blob = await fetch(url).then((res) => res.blob());
	return new Promise<string>((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result as string);
		reader.onerror = reject;
		reader.readAsDataURL(blob);
	});
}

/**
 * Inlines only the card fonts. Letting html-to-image embed every font face on
 * the page is slow and, with remote stylesheets, silently falls back to
 * system fonts in the exported PNG.
 */
function getFontCss() {
	fontCss ??= Promise.all(
		FONT_FILES.map(
			async (font) =>
				`@font-face{font-family:"${font.family}";font-style:normal;font-weight:${font.weight};font-display:block;src:url(${await toDataUrl(font.url)}) format("woff2");unicode-range:${font.range};}`,
		),
	)
		.then((rules) => rules.join("\n"))
		.catch((error) => {
			fontCss = null;
			throw error;
		});
	return fontCss;
}

const isWebKit =
	typeof navigator !== "undefined" &&
	/AppleWebKit/.test(navigator.userAgent) &&
	!/Chrome|Chromium|Edg/.test(navigator.userAgent);

export async function renderCard(
	node: HTMLElement,
	size: { width: number; height: number },
): Promise<Blob> {
	await document.fonts.ready;
	const options = {
		width: size.width,
		height: size.height,
		canvasWidth: size.width,
		canvasHeight: size.height,
		pixelRatio: 1,
		cacheBust: false,
		fontEmbedCSS: await getFontCss(),
		style: { transform: "none" },
	};
	// Safari often paints images and fonts only on the second pass.
	if (isWebKit) await toBlob(node, options);
	const blob = await toBlob(node, options);
	if (!blob) throw new Error("Couldn't create the image.");
	return blob;
}

function downloadBlob(blob: Blob, fileName: string) {
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = fileName;
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Browsers can drop downloads started at the same moment, so space them out. */
export async function downloadImages(
	images: { blob: Blob; fileName: string }[],
) {
	for (const [i, { blob, fileName }] of images.entries()) {
		if (i > 0) await new Promise((resolve) => setTimeout(resolve, 300));
		downloadBlob(blob, fileName);
	}
}

export function canCopyImage() {
	return (
		typeof window !== "undefined" &&
		"ClipboardItem" in window &&
		typeof navigator.clipboard?.write === "function"
	);
}

/**
 * Copies a PNG to the clipboard. The blob is passed as a promise so Safari
 * still treats the write as part of the click.
 */
export async function copyImage(blob: Promise<Blob>) {
	await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
}

export function canShareFiles() {
	if (typeof navigator === "undefined" || !navigator.canShare) return false;
	const probe = new File([""], "card.png", { type: "image/png" });
	return navigator.canShare({ files: [probe] });
}

export async function shareImages(
	images: { blob: Blob; fileName: string }[],
	text: string,
) {
	const files = images.map(
		({ blob, fileName }) => new File([blob], fileName, { type: "image/png" }),
	);
	await navigator.share({ files, text });
}
