import { useEffect, useState } from "react";
import {
	clearRecentSongs,
	type RecentSong,
	readRecentSongs,
} from "#/lib/recent-songs";

export function RecentSongs({ onPick }: { onPick: (id: number) => void }) {
	const [songs, setSongs] = useState<RecentSong[]>([]);

	// Storage only exists in the browser, so read it after hydration.
	useEffect(() => setSongs(readRecentSongs()), []);

	if (songs.length === 0) return null;

	return (
		<section
			aria-label="Recent songs"
			className="animate-rise mx-auto mt-4 w-full max-w-2xl"
		>
			<div className="mb-2 flex items-center justify-between px-1">
				<h2 className="text-sm font-medium text-muted">Recent</h2>
				<button
					type="button"
					onClick={() => {
						clearRecentSongs();
						setSongs([]);
					}}
					className="cursor-pointer rounded-md px-2 py-1 text-sm text-muted transition-colors hover:text-ink"
				>
					Clear
				</button>
			</div>
			<ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
				{songs.map((song) => (
					<li key={song.id} className="min-w-0">
						<button
							type="button"
							onClick={() => onPick(song.id)}
							className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface p-2 text-left transition-colors hover:bg-hover"
						>
							{song.cover ? (
								<img
									src={song.cover}
									alt=""
									className="size-11 shrink-0 rounded-lg object-cover"
								/>
							) : (
								<span className="size-11 shrink-0 rounded-lg bg-hover" />
							)}
							<span className="min-w-0">
								<span className="block truncate text-sm font-medium text-ink">
									{song.trackName}
								</span>
								<span className="block truncate text-sm text-muted">
									{song.artistName}
								</span>
							</span>
						</button>
					</li>
				))}
			</ul>
		</section>
	);
}
