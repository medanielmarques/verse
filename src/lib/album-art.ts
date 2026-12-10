export interface AlbumArt {
	/** Square cover as a data URL, safe to embed in exported images. */
	cover: string;
	/** Heavily blurred cover for full bleed backgrounds. */
	blurred: string;
	/** A representative color picked from the cover. */
	color: [number, number, number];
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
	return [r / total, g / total, b / total].map(Math.round) as [
		number,
		number,
		number,
	];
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

	// Upscaling a tiny copy gives a soft blur in every browser, including
	// ones without canvas filter support.
	const blurred = document.createElement("canvas");
	blurred.width = 540;
	blurred.height = 540;
	const blurCtx = blurred.getContext("2d");
	if (!blurCtx) throw new Error("Canvas unavailable");
	const tiny = document.createElement("canvas");
	tiny.width = 12;
	tiny.height = 12;
	tiny.getContext("2d")?.drawImage(bitmap, 0, 0, 12, 12);
	blurCtx.imageSmoothingEnabled = true;
	blurCtx.imageSmoothingQuality = "high";
	blurCtx.drawImage(tiny, -40, -40, 620, 620);
	bitmap.close();

	return {
		cover: cover.toDataURL("image/jpeg", 0.9),
		blurred: blurred.toDataURL("image/jpeg", 0.85),
		color,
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
