import { pickPalette, type Rgb } from "#/lib/palette";

export interface AlbumArt {
	/** Square cover as a data URL, safe to embed in exported images. */
	cover: string;
	/** Blurred covers for full bleed backgrounds. */
	blurred: { soft: string; strong: string };
	/** How bright the lightest parts of the cover are, from 0 to 1. */
	brightness: number;
	/** A representative color picked from the cover. */
	color: Rgb;
	/** Distinct colors to choose from, starting with `color`. */
	palette: Rgb[];
}

async function findArtworkUrl(
	artistName: string,
	trackName?: string,
	albumName?: string,
): Promise<string | null> {
	const term = [artistName, trackName ?? albumName].filter(Boolean).join(" ");
	if (!term.trim()) return null;
	const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=1`;
	const res = await fetch(url);
	if (!res.ok) return null;
	const data = (await res.json()) as {
		results?: { artworkUrl100?: string }[];
	};
	const artwork = data.results?.[0]?.artworkUrl100;
	return artwork ? artwork.replace("100x100", "600x600") : null;
}

function pickColor(ctx: CanvasRenderingContext2D, size: number) {
	const { data } = ctx.getImageData(0, 0, size, size);
	let r = 0;
	let g = 0;
	let b = 0;
	let total = 0;
	for (let i = 0; i < data.length; i += 4) {
		const pr = data[i];
		const pg = data[i + 1];
		const pb = data[i + 2];
		const max = Math.max(pr, pg, pb);
		const min = Math.min(pr, pg, pb);
		// Favor saturated, mid-bright pixels over gray, black and white ones.
		const saturation = max === 0 ? 0 : (max - min) / max;
		const brightness = max / 255;
		const weight =
			0.05 + saturation * saturation * (1 - Math.abs(brightness - 0.6));
		r += pr * weight;
		g += pg * weight;
		b += pb * weight;
		total += weight;
	}
	return [r / total, g / total, b / total].map(Math.round) as Rgb;
}

/** Brightness that 90% of the pixels stay under, so small glints don't count. */
function pickBrightness(ctx: CanvasRenderingContext2D, size: number) {
	const { data } = ctx.getImageData(0, 0, size, size);
	const values: number[] = [];
	for (let i = 0; i < data.length; i += 4) {
		values.push(
			(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255,
		);
	}
	values.sort((a, b) => a - b);
	return values[Math.floor(values.length * 0.9)];
}

function resized(source: CanvasImageSource, size: number, bleed = 0) {
	const canvas = document.createElement("canvas");
	canvas.width = size;
	canvas.height = size;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("Canvas unavailable");
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = "high";
	ctx.drawImage(source, -bleed, -bleed, size + bleed * 2, size + bleed * 2);
	return canvas;
}

/**
 * Shrinks the cover and scales it back up, which blurs in every browser,
 * including ones without canvas filter support. A smaller `detail` blurs more.
 */
function blurCover(bitmap: ImageBitmap, detail: number) {
	let canvas = resized(bitmap, detail);
	// Doubling in steps keeps the blur smooth instead of blocky.
	while (canvas.width * 2 < 540) canvas = resized(canvas, canvas.width * 2);
	return resized(canvas, 540, 40).toDataURL("image/jpeg", 0.88);
}

async function processImage(blob: Blob): Promise<AlbumArt> {
	const bitmap = await createImageBitmap(blob);

	const cover = document.createElement("canvas");
	cover.width = 240;
	cover.height = 240;
	cover.getContext("2d")?.drawImage(bitmap, 0, 0, 240, 240);

	const sample = document.createElement("canvas");
	sample.width = 24;
	sample.height = 24;
	const sampleCtx = sample.getContext("2d", { willReadFrequently: true });
	if (!sampleCtx) throw new Error("Canvas unavailable");
	sampleCtx.drawImage(bitmap, 0, 0, 24, 24);
	const color = pickColor(sampleCtx, 24);

	const palette = pickPalette(sampleCtx.getImageData(0, 0, 24, 24).data, color);
	const brightness = pickBrightness(sampleCtx, 24);
	const blurred = {
		soft: blurCover(bitmap, 40),
		strong: blurCover(bitmap, 12),
	};
	bitmap.close();

	return {
		cover: cover.toDataURL("image/jpeg", 0.9),
		blurred,
		brightness,
		color,
		palette,
	};
}

export async function fetchAlbumArt(song: {
	artistName: string;
	trackName?: string;
	albumName?: string;
}): Promise<AlbumArt | null> {
	try {
		const url = await findArtworkUrl(
			song.artistName,
			song.trackName,
			song.albumName,
		);
		if (!url) return null;
		const res = await fetch(url);
		if (!res.ok) return null;
		return await processImage(await res.blob());
	} catch {
		return null;
	}
}
