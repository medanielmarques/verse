// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
	clearRecentSongs,
	MAX_RECENT,
	readRecentSongs,
	rememberSong,
} from "#/lib/recent-songs";

const song = (id: number, cover?: string) => ({
	id,
	trackName: `Song ${id}`,
	artistName: "Artist",
	cover,
});

describe("recent songs", () => {
	beforeEach(() => localStorage.clear());

	it("puts the latest song first without duplicates", () => {
		for (const id of [1, 2, 1]) rememberSong(song(id));
		expect(readRecentSongs().map((s) => s.id)).toEqual([1, 2]);
	});

	it("keeps only the latest songs", () => {
		for (let id = 1; id <= MAX_RECENT + 2; id++) rememberSong(song(id));
		expect(readRecentSongs()).toHaveLength(MAX_RECENT);
		expect(readRecentSongs()[0].id).toBe(MAX_RECENT + 2);
	});

	it("keeps a cover saved earlier", () => {
		rememberSong(song(1, "data:cover"));
		rememberSong(song(1));
		expect(readRecentSongs()[0].cover).toBe("data:cover");
	});

	it("ignores broken data and can be cleared", () => {
		localStorage.setItem("verse:recent-songs", "{oops");
		expect(readRecentSongs()).toEqual([]);
		localStorage.setItem("verse:recent-songs", '[null, {"id": "x"}]');
		expect(readRecentSongs()).toEqual([]);
		rememberSong(song(1));
		clearRecentSongs();
		expect(readRecentSongs()).toEqual([]);
	});
});
