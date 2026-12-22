import { describe, expect, it } from "vitest";
import { scrimFor } from "#/lib/card-styles";

describe("scrimFor", () => {
	it("keeps the default scrim on dark covers", () => {
		expect(scrimFor(0)).toEqual([0.38, 0.55]);
		expect(scrimFor(0.4)).toEqual([0.38, 0.55]);
	});

	it("darkens bright covers until white text reads well", () => {
		const [top, bottom] = scrimFor(1);
		expect(top).toBeCloseTo(0.58);
		expect(bottom).toBeCloseTo(0.58);
	});
});
