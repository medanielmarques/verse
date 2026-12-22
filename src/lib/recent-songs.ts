export interface RecentSong {
	id: number;
	trackName: string;
	artistName: string;
	/** Small cover as a data URL. */
	cover?: string;
}

const KEY = "verse:recent-songs";
export const MAX_RECENT = 6;

function isRecentSong(value: unknown): value is RecentSong {
	const song = value as RecentSong | null;
	return (
		typeof song === "object" &&
		song !== null &&
		typeof song.id === "number" &&
		typeof song.trackName === "string" &&
		typeof song.artistName === "string"
	);
}

/** Storage can be blocked or hold bad data; recents are never worth an error. */
export function readRecentSongs(): RecentSong[] {
	try {
		const data = JSON.parse(localStorage.getItem(KEY) ?? "[]");
		return Array.isArray(data)
			? data.filter(isRecentSong).slice(0, MAX_RECENT)
			: [];
	} catch {
		return [];
	}
}

/** Moves the song to the front, keeping a cover saved earlier. */
export function rememberSong(song: RecentSong) {
	const songs = readRecentSongs();
	const cover = song.cover ?? songs.find((s) => s.id === song.id)?.cover;
	const next: RecentSong = {
		id: song.id,
		trackName: song.trackName,
		artistName: song.artistName,
		...(cover ? { cover } : {}),
	};
	try {
		localStorage.setItem(
			KEY,
			JSON.stringify(
				[next, ...songs.filter((s) => s.id !== song.id)].slice(0, MAX_RECENT),
			),
		);
	} catch {}
}

export function clearRecentSongs() {
	try {
		localStorage.removeItem(KEY);
	} catch {}
}
