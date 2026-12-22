import { describe, expect, it } from "vitest";
import type { LrclibSong } from "#/lib/lrclib";
import {
	cardFileName,
	cleanResults,
	hasLyrics,
	linesBetween,
	linesInStanza,
	maxCardCount,
	parseLyrics,
	selectedGroups,
	selectedText,
	splitGroups,
} from "#/lib/lyrics";

const plain = "[Verse]\nOne\nTwo\n\n[Chorus]\nThree\nFour\n\nFive";

describe("parseLyrics", () => {
	it("splits stanzas and turns bracketed lines into section labels", () => {
		const rows = parseLyrics({ plainLyrics: plain });
		expect(rows.map((r) => r.kind)).toEqual([
			"section",
			"line",
			"line",
			"section",
			"line",
			"line",
			"line",
		]);
		expect(rows.map((r) => r.stanza)).toEqual([0, 0, 0, 1, 1, 1, 2]);
	});

	it("keeps the indices older share links used", () => {
		const rows = parseLyrics({ plainLyrics: plain });
		const old = plain.split("\n").filter(Boolean);
		for (const row of rows) {
			const text = row.kind === "line" ? row.text : `[${row.label}]`;
			expect(old[row.index]).toBe(text);
		}
	});

	it("strips timestamps from synced lyrics and keeps old indices", () => {
		const synced = "[00:01.00] Hello\n[00:02.50] \n[00:03.10] [01:00.00] World";
		const rows = parseLyrics({ syncedLyrics: synced });
		expect(rows).toEqual([
			{ kind: "line", index: 0, text: "Hello", stanza: 0 },
			{ kind: "line", index: 2, text: "World", stanza: 1 },
		]);
	});

	it("prefers plain lyrics and handles missing songs", () => {
		expect(parseLyrics(null)).toEqual([]);
		const rows = parseLyrics({
			plainLyrics: "Plain",
			syncedLyrics: "[00:01.00] Synced",
		});
		expect(selectedText(rows, [0])).toEqual(["Plain"]);
	});

	it("handles Windows line endings", () => {
		const rows = parseLyrics({ plainLyrics: "One\r\nTwo\r\n\r\nThree" });
		expect(selectedText(rows, [0, 1, 3])).toEqual(["One", "Two", "Three"]);
	});
});

describe("selection helpers", () => {
	const rows = parseLyrics({ plainLyrics: plain });

	it("returns lines in song order and skips section labels", () => {
		expect(selectedText(rows, [5, 1, 0, 99])).toEqual(["One", "Four"]);
	});

	it("groups consecutive lines and splits gaps", () => {
		const texts = (selected: number[]) =>
			selectedGroups(rows, selected).map((group) => group.map((l) => l.text));
		expect(texts([1, 2, 4, 6])).toEqual([["One", "Two"], ["Three"], ["Five"]]);
		expect(texts([4, 5])).toEqual([["Three", "Four"]]);
		expect(selectedGroups(rows, [4])).toEqual([[{ index: 4, text: "Three" }]]);
	});

	it("selects ranges and stanzas without labels", () => {
		expect(linesBetween(rows, 5, 1)).toEqual([1, 2, 4, 5]);
		expect(linesInStanza(rows, 1)).toEqual([4, 5]);
	});
});

describe("cleanResults", () => {
	const song = (over: Partial<LrclibSong>): LrclibSong => ({
		id: 1,
		trackName: "Song",
		artistName: "Artist",
		plainLyrics: "la",
		...over,
	});

	it("drops instrumentals and songs without lyrics", () => {
		expect(hasLyrics(song({ instrumental: true }))).toBe(false);
		expect(
			hasLyrics(song({ plainLyrics: "", syncedLyrics: "[00:01.00] " })),
		).toBe(false);
		const results = cleanResults([
			song({ id: 1, instrumental: true }),
			song({ id: 2, plainLyrics: undefined }),
			song({ id: 3, trackName: "Other" }),
		]);
		expect(results.map((s) => s.id)).toEqual([3]);
	});

	it("collapses duplicates and keeps the best version in first position", () => {
		const results = cleanResults([
			song({ id: 1, plainLyrics: undefined, syncedLyrics: "[00:01.00] la" }),
			song({ id: 2, trackName: "Different" }),
			song({ id: 3, trackName: "SONG ", albumName: "Album" }),
		]);
		expect(results.map((s) => s.id)).toEqual([3, 2]);
	});
});

describe("cardFileName", () => {
	it("removes characters file systems reject", () => {
		expect(
			cardFileName({ artistName: "AC/DC", trackName: 'What? "Now"' }),
		).toBe("ACDC - What Now.png");
	});

	it("numbers the images of a split quote", () => {
		expect(cardFileName({ artistName: "A", trackName: "B" }, 2)).toBe(
			"A - B (2).png",
		);
	});
});

describe("splitGroups", () => {
	const stanzas = (...sizes: number[]) => {
		let index = 0;
		return sizes.map((size) =>
			Array.from({ length: size }, () => ({
				index: index++,
				text: "a short line",
			})),
		);
	};
	const sizes = (cards: ReturnType<typeof splitGroups>) =>
		cards.map((card) => card.map((group) => group.length));

	it("keeps a single card untouched", () => {
		const groups = stanzas(2, 2);
		expect(splitGroups(groups, 1)).toEqual([groups]);
	});

	it("prefers cutting between stanzas", () => {
		expect(sizes(splitGroups(stanzas(5, 4), 2))).toEqual([[5], [4]]);
		expect(sizes(splitGroups(stanzas(4, 4, 4), 3))).toEqual([[4], [4], [4]]);
	});

	it("cuts a long stanza when there is no better place", () => {
		expect(sizes(splitGroups(stanzas(8), 2))).toEqual([[4], [4]]);
	});

	it("keeps every line in order", () => {
		const groups = stanzas(3, 1, 7);
		const lines = splitGroups(groups, 3).flat(2);
		expect(lines).toEqual(groups.flat());
	});

	it("limits the cards to what the selection can fill", () => {
		expect([3, 4, 5, 6, 12].map(maxCardCount)).toEqual([1, 2, 2, 3, 3]);
		expect(splitGroups(stanzas(2), 3)).toHaveLength(2);
	});
});
