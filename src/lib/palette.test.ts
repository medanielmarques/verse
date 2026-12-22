import { describe, expect, it } from "vitest";
import { hexToRgb, pickPalette, type Rgb, rgbToHex } from "#/lib/palette";

const pixels = (...runs: [Rgb, number][]) =>
	runs.flatMap(([color, count]) =>
		Array.from({ length: count }, () => [...color, 255]).flat(),
	);

describe("pickPalette", () => {
	it("keeps the main color first and adds distinct ones", () => {
		const data = pixels([[200, 20, 20], 60], [[20, 20, 200], 40]);
		expect(pickPalette(data, [200, 20, 20])).toEqual([
			[200, 20, 20],
			[20, 20, 200],
		]);
	});

	it("skips near duplicates and stray pixels", () => {
		const data = pixels(
			[[200, 20, 20], 500],
			[[180, 30, 30], 495],
			[[0, 255, 0], 5],
		);
		expect(pickPalette(data, [200, 20, 20])).toEqual([[200, 20, 20]]);
	});

	it("returns at most four colors", () => {
		const data = pixels(
			[[255, 0, 0], 10],
			[[0, 255, 0], 10],
			[[0, 0, 255], 10],
			[[255, 255, 0], 10],
			[[0, 255, 255], 10],
		);
		expect(pickPalette(data, [128, 128, 128])).toHaveLength(4);
	});
});

describe("hex colors", () => {
	it("round-trips and rejects malformed values", () => {
		expect(hexToRgb(rgbToHex([1, 128, 255]))).toEqual([1, 128, 255]);
		expect(hexToRgb("red")).toBeNull();
		expect(hexToRgb(null)).toBeNull();
	});
});
