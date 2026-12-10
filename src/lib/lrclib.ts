const LRCLIB_BASE = "https://lrclib.net/api";

export interface LrclibSong {
	id: number;
	trackName: string;
	artistName: string;
	albumName?: string;
	duration?: number;
	instrumental?: boolean;
	plainLyrics?: string;
	syncedLyrics?: string;
}

export async function searchSongs(
	query: string,
	signal?: AbortSignal,
): Promise<LrclibSong[]> {
	const url = `${LRCLIB_BASE}/search?q=${encodeURIComponent(query)}`;
	const response = await fetch(url, { signal });
	if (!response.ok) throw new Error("Search is unavailable right now.");
	const data = await response.json();
	return Array.isArray(data) ? (data as LrclibSong[]) : [];
}

export async function getSongById(id: number): Promise<LrclibSong | null> {
	const url = `${LRCLIB_BASE}/get/${id}`;
	const response = await fetch(url);
	if (response.status === 404) return null;
	if (!response.ok) throw new Error("Couldn't load this song right now.");
	const data = await response.json();
	return data as LrclibSong;
}
