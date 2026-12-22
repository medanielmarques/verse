import type { LrclibSong } from "#/lib/lrclib";

export type LyricRow =
	| {
			kind: "line";
			/** Stable index used in share URLs: position among non-empty raw lines. */
			index: number;
			text: string;
			/** Index of the stanza this line belongs to. */
			stanza: number;
	  }
	| {
			kind: "section";
			index: number;
			label: string;
			stanza: number;
	  };

const TIMESTAMP = /\[\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?\]/g;
const SECTION = /^\[(.+)\]$/;

function rawLyrics(song: Pick<LrclibSong, "plainLyrics" | "syncedLyrics">) {
	if (song.plainLyrics?.trim()) return song.plainLyrics;
	return song.syncedLyrics ?? "";
}

export function hasLyrics(
	song: Pick<LrclibSong, "plainLyrics" | "syncedLyrics" | "instrumental">,
) {
	if (song.instrumental) return false;
	return rawLyrics(song).replace(TIMESTAMP, "").trim().length > 0;
}

/**
 * Splits lyrics into rows. Blank lines start a new stanza and bracketed lines
 * like "[Chorus]" become section labels. Indices count every non-empty line,
 * which keeps links made before this parser was added pointing at the same lines.
 */
export function parseLyrics(
	song: Pick<LrclibSong, "plainLyrics" | "syncedLyrics"> | null | undefined,
): LyricRow[] {
	if (!song) return [];
	const rows: LyricRow[] = [];
	let index = 0;
	let stanza = 0;
	let pendingBreak = false;

	for (const rawLine of rawLyrics(song).split("\n")) {
		const original = rawLine.trim();
		const text = original.replace(TIMESTAMP, "").replace(/\s+/g, " ").trim();
		if (!text) {
			if (rows.length > 0) pendingBreak = true;
			// Earlier versions counted any non-empty raw line (such as a bare
			// timestamp), so keep counting them to keep old share links valid.
			if (rawLine.length > 0) index += 1;
			continue;
		}
		const section = SECTION.exec(text);
		if (rows.length > 0 && (pendingBreak || section)) stanza += 1;
		pendingBreak = false;
		if (section) {
			rows.push({ kind: "section", index, label: section[1].trim(), stanza });
		} else {
			rows.push({ kind: "line", index, text, stanza });
		}
		index += 1;
	}
	return rows;
}

/** Returns the selected lines in song order, ignoring unknown or label indices. */
export function selectedText(rows: LyricRow[], selected: number[]): string[] {
	const wanted = new Set(selected);
	return rows
		.filter(
			(row): row is Extract<LyricRow, { kind: "line" }> =>
				row.kind === "line" && wanted.has(row.index),
		)
		.map((row) => row.text);
}

export function linesInStanza(rows: LyricRow[], stanza: number): number[] {
	return rows
		.filter((row) => row.kind === "line" && row.stanza === stanza)
		.map((row) => row.index);
}

export function linesBetween(rows: LyricRow[], a: number, b: number): number[] {
	const [from, to] = a < b ? [a, b] : [b, a];
	return rows
		.filter(
			(row) => row.kind === "line" && row.index >= from && row.index <= to,
		)
		.map((row) => row.index);
}

function normalize(value: string | undefined) {
	return (value ?? "")
		.toLowerCase()
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.replace(/\s+/g, " ")
		.trim();
}

/**
 * Drops results without lyrics and collapses duplicates of the same track by
 * the same artist, keeping the version with plain lyrics and an album name.
 */
export function cleanResults(results: LrclibSong[]): LrclibSong[] {
	const best = new Map<string, LrclibSong>();
	const order: string[] = [];
	const score = (song: LrclibSong) =>
		(song.plainLyrics?.trim() ? 2 : 0) + (song.albumName ? 1 : 0);

	for (const song of results) {
		if (!hasLyrics(song)) continue;
		const key = `${normalize(song.trackName)}|${normalize(song.artistName)}`;
		const current = best.get(key);
		if (!current) {
			best.set(key, song);
			order.push(key);
		} else if (score(song) > score(current)) {
			best.set(key, song);
		}
	}
	return order.map((key) => best.get(key) as LrclibSong);
}

export function formatDuration(seconds: number | null | undefined) {
	if (seconds == null || !Number.isFinite(seconds)) return null;
	const mins = Math.floor(seconds / 60);
	const secs = Math.floor(seconds % 60);
	return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/** `part` numbers the image when a quote is split into several cards. */
export function cardFileName(
	song: { trackName: string; artistName: string },
	part?: number,
) {
	const base = `${song.artistName} - ${song.trackName}`
		.replace(/[\\/:*?"<>|]+/g, "")
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, 80);
	return `${base || "verse"}${part ? ` (${part})` : ""}.png`;
}

export interface CardLine {
	index: number;
	text: string;
}

/**
 * Groups the selected lines by stanza so the card can leave a little air
 * between lines picked from different parts of the song.
 */
export function selectedGroups(
	rows: LyricRow[],
	selected: number[],
): CardLine[][] {
	const wanted = new Set(selected);
	const groups: CardLine[][] = [];
	let lastStanza: number | null = null;
	let lastIndex: number | null = null;
	for (const row of rows) {
		if (row.kind !== "line" || !wanted.has(row.index)) continue;
		const continues =
			lastStanza === row.stanza &&
			lastIndex !== null &&
			!rows.some(
				(other) =>
					other.kind === "line" &&
					other.index > (lastIndex as number) &&
					other.index < row.index,
			);
		const line = { index: row.index, text: row.text };
		if (continues) groups[groups.length - 1].push(line);
		else groups.push([line]);
		lastStanza = row.stanza;
		lastIndex = row.index;
	}
	return groups;
}

export const CARD_COUNTS = [1, 2, 3] as const;
export type CardCount = (typeof CARD_COUNTS)[number];

/** How many cards a quote can be split into, with at least two lines each. */
export function maxCardCount(lineCount: number): CardCount {
	if (lineCount >= 6) return 3;
	return lineCount >= 4 ? 2 : 1;
}

/** Splits the lines into the wanted number of cards, or as many as they fill. */
export function splitIntoCards(groups: CardLine[][], wanted: number) {
	return splitGroups(
		groups,
		Math.min(wanted, maxCardCount(groups.flat().length)),
	);
}

/** Characters that fit in one row of a card, roughly. */
const ROW_LENGTH = 34;

/**
 * Splits the lines into `count` cards of similar length, preferring to cut
 * between stanzas over cutting one in half.
 */
export function splitGroups(
	groups: CardLine[][],
	count: number,
): CardLine[][][] {
	const lines = groups.flatMap((group, g) =>
		group.map((line, i) => ({ line, group: g, startsGroup: i === 0 })),
	);
	const total = Math.max(1, Math.min(count, lines.length));
	if (total === 1) return [groups];

	// sums[i] is the weight of the first i lines.
	const sums = [0];
	for (const { line } of lines) {
		const rows = Math.ceil(line.text.length / ROW_LENGTH);
		sums.push(sums[sums.length - 1] + rows + 0.5);
	}

	let best = { cost: Number.POSITIVE_INFINITY, cuts: [] as number[] };
	const search = (cuts: number[], longest: number, penalty: number) => {
		const from = cuts[cuts.length - 1] ?? 0;
		const left = total - cuts.length;
		if (left === 1) {
			const cost = Math.max(longest, sums[lines.length] - sums[from]) + penalty;
			if (cost < best.cost) best = { cost, cuts };
			return;
		}
		for (let cut = from + 1; cut <= lines.length - left + 1; cut++) {
			search(
				[...cuts, cut],
				Math.max(longest, sums[cut] - sums[from]),
				penalty + (lines[cut].startsGroup ? 0 : 1.6),
			);
		}
	};
	search([], 0, 0);

	return [0, ...best.cuts].map((from, i) => {
		const card: CardLine[][] = [];
		let last = -1;
		for (const { line, group } of lines.slice(from, best.cuts[i])) {
			if (group === last) card[card.length - 1].push(line);
			else card.push([line]);
			last = group;
		}
		return card;
	});
}
