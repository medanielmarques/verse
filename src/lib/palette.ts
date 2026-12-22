export type Rgb = [number, number, number];

const MAX_COLORS = 4;
/** RGB distance under which two colors look like the same choice. */
const MIN_DISTANCE = 64;
/** Share of the cover a color needs, so stray pixels don't become options. */
const MIN_SHARE = 0.01;

function distance(a: Rgb, b: Rgb) {
	return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function saturation([r, g, b]: Rgb) {
	const max = Math.max(r, g, b);
	return max === 0 ? 0 : (max - Math.min(r, g, b)) / max;
}

/**
 * Picks a few distinct colors from RGBA pixels. `main` always comes first and
 * the rest favor colors that are common and saturated.
 */
export function pickPalette(data: ArrayLike<number>, main: Rgb): Rgb[] {
	const buckets = new Map<number, { sum: Rgb; count: number }>();
	for (let i = 0; i < data.length; i += 4) {
		const key =
			((data[i] >> 5) << 6) | ((data[i + 1] >> 5) << 3) | (data[i + 2] >> 5);
		const bucket = buckets.get(key) ?? { sum: [0, 0, 0] as Rgb, count: 0 };
		bucket.sum[0] += data[i];
		bucket.sum[1] += data[i + 1];
		bucket.sum[2] += data[i + 2];
		bucket.count += 1;
		buckets.set(key, bucket);
	}

	const minCount = (data.length / 4) * MIN_SHARE;
	const candidates = [...buckets.values()]
		.filter(({ count }) => count >= minCount)
		.map(({ sum, count }) => {
			const color = sum.map((v) => Math.round(v / count)) as Rgb;
			return { color, score: count * (0.3 + saturation(color)) };
		})
		.sort((a, b) => b.score - a.score);

	const palette = [main];
	for (const { color } of candidates) {
		if (palette.length === MAX_COLORS) break;
		if (palette.every((other) => distance(other, color) >= MIN_DISTANCE)) {
			palette.push(color);
		}
	}
	return palette;
}

export function rgbToHex(color: Rgb) {
	return color
		.map((v) =>
			Math.round(Math.max(0, Math.min(255, v)))
				.toString(16)
				.padStart(2, "0"),
		)
		.join("");
}

/** Reads six hex digits without the leading "#", or null when malformed. */
export function hexToRgb(hex: string | null | undefined): Rgb | null {
	if (!hex || !/^[0-9a-f]{6}$/i.test(hex)) return null;
	return [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as Rgb;
}
