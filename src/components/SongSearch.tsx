import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Loader2, Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { LrclibSong } from "#/lib/lrclib";
import { searchSongs } from "#/lib/lrclib";
import { cleanResults, formatDuration } from "#/lib/lyrics";

interface SongSearchProps {
	query: string;
	onQueryChange: (value: string) => void;
	onPick: (song: LrclibSong) => void;
}

function useDebounced<T>(value: T, delay: number) {
	const [debounced, setDebounced] = useState(value);
	useEffect(() => {
		const id = setTimeout(() => setDebounced(value), delay);
		return () => clearTimeout(id);
	}, [value, delay]);
	return debounced;
}

export function SongSearch({ query, onQueryChange, onPick }: SongSearchProps) {
	const [input, setInput] = useState(query);
	const [active, setActive] = useState(0);
	const inputRef = useRef<HTMLInputElement>(null);
	const listId = useId();
	const term = useDebounced(input.trim(), 300);
	const searching = term.length >= 2;

	useEffect(() => {
		onQueryChange(term);
	}, [term, onQueryChange]);

	useEffect(() => {
		inputRef.current?.focus();
	}, []);

	const { data, isFetching, isError, refetch } = useQuery({
		queryKey: ["search", term],
		queryFn: async ({ signal }) =>
			cleanResults(await searchSongs(term, signal)),
		enabled: searching,
		placeholderData: keepPreviousData,
		staleTime: 5 * 60 * 1000,
	});

	const results = searching ? (data ?? []) : [];
	const waiting = input.trim() !== term || (isFetching && !data);

	// biome-ignore lint/correctness/useExhaustiveDependencies: reset the highlight for each new result list
	useEffect(() => setActive(0), [data]);

	function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
		if (event.key === "ArrowDown") {
			event.preventDefault();
			setActive((i) => Math.min(i + 1, results.length - 1));
		} else if (event.key === "ArrowUp") {
			event.preventDefault();
			setActive((i) => Math.max(i - 1, 0));
		} else if (event.key === "Enter" && results[active]) {
			event.preventDefault();
			onPick(results[active]);
		} else if (event.key === "Escape") {
			setInput("");
		}
	}

	return (
		<div className="mx-auto w-full max-w-2xl">
			<div className="relative">
				<Search
					className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-faint"
					aria-hidden
				/>
				<input
					ref={inputRef}
					type="search"
					value={input}
					onChange={(event) => setInput(event.target.value)}
					onKeyDown={handleKeyDown}
					placeholder="Search a song or artist"
					aria-label="Search a song or artist"
					aria-controls={listId}
					autoComplete="off"
					spellCheck={false}
					className="h-14 w-full rounded-2xl border border-line bg-surface pr-12 pl-12 text-lg text-ink shadow-sm outline-none transition-shadow placeholder:text-faint focus:border-ink/30 focus:shadow-[0_0_0_4px_var(--hover)] [&::-webkit-search-cancel-button]:hidden"
				/>
				<div className="absolute top-1/2 right-3 -translate-y-1/2">
					{searching && waiting ? (
						<Loader2
							className="size-5 animate-spin text-faint"
							aria-label="Searching"
						/>
					) : input ? (
						<button
							type="button"
							onClick={() => {
								setInput("");
								inputRef.current?.focus();
							}}
							className="flex size-8 cursor-pointer items-center justify-center rounded-full text-faint transition-colors hover:bg-hover hover:text-ink"
							aria-label="Clear search"
						>
							<X className="size-4" />
						</button>
					) : null}
				</div>
			</div>

			<div className="mt-4">
				{isError && !waiting && (
					<div className="rounded-2xl border border-line bg-surface px-5 py-6 text-center text-muted">
						Search is unavailable right now.{" "}
						<button
							type="button"
							onClick={() => refetch()}
							className="cursor-pointer font-medium text-ink underline underline-offset-4"
						>
							Try again
						</button>
					</div>
				)}

				{searching && !waiting && !isError && results.length === 0 && (
					<p className="px-1 py-6 text-center text-muted">
						No lyrics found for “{term}”. Try adding the artist name.
					</p>
				)}

				{results.length > 0 && (
					<ul
						id={listId}
						aria-label="Songs"
						className={`m-0 list-none divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface p-0 shadow-sm transition-opacity ${waiting ? "opacity-60" : ""}`}
					>
						{results.slice(0, 12).map((song, i) => (
							<li key={song.id}>
								<button
									type="button"
									onClick={() => onPick(song)}
									onMouseEnter={() => setActive(i)}
									className={`flex w-full cursor-pointer items-center gap-4 px-5 py-3.5 text-left transition-colors ${i === active ? "bg-hover" : ""}`}
								>
									<div className="min-w-0 flex-1">
										<div className="truncate font-medium text-ink">
											{song.trackName}
										</div>
										<div className="truncate text-sm text-muted">
											{[song.artistName, song.albumName]
												.filter(Boolean)
												.join(" · ")}
										</div>
									</div>
									{formatDuration(song.duration) && (
										<span className="shrink-0 text-sm text-faint tabular-nums">
											{formatDuration(song.duration)}
										</span>
									)}
								</button>
							</li>
						))}
					</ul>
				)}
			</div>
		</div>
	);
}
