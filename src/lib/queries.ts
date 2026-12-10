import { useQuery } from "@tanstack/react-query";
import { fetchAlbumArt } from "#/lib/album-art";
import { useMounted } from "#/lib/hooks";
import type { LrclibSong } from "#/lib/lrclib";
import { getSongById } from "#/lib/lrclib";

export function useSong(songId: number | null) {
	return useQuery({
		queryKey: ["song", songId],
		queryFn: () => getSongById(songId as number),
		enabled: songId != null,
		staleTime: Number.POSITIVE_INFINITY,
		retry: 1,
	});
}

export function useAlbumArt(song: LrclibSong | null | undefined) {
	const mounted = useMounted();
	return useQuery({
		queryKey: ["art", song?.artistName, song?.trackName],
		queryFn: () => fetchAlbumArt(song as LrclibSong),
		enabled: mounted && !!song,
		staleTime: Number.POSITIVE_INFINITY,
	});
}
