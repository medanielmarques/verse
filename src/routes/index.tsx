import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, X } from "lucide-react";
import { useQueryStates } from "nuqs";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CardEditor, type EditorSettings } from "#/components/CardEditor";
import { LyricsPicker } from "#/components/LyricsPicker";
import { RecentSongs } from "#/components/RecentSongs";
import { SongSearch } from "#/components/SongSearch";
import {
	buildCardShareUrl,
	cardSearchParsers,
	effectiveStyle,
} from "#/lib/card-search-params";
import { useMediaQuery, useMounted, useViewportHeight } from "#/lib/hooks";
import type { LrclibSong } from "#/lib/lrclib";
import {
	type CardCount,
	maxCardCount,
	parseLyrics,
	selectedGroups,
	splitIntoCards,
} from "#/lib/lyrics";
import { useAlbumArt, useSong } from "#/lib/queries";
import { rememberSong } from "#/lib/recent-songs";

export const Route = createFileRoute("/")({ component: App });

/** Settings tied to one song, cleared when another one is picked. */
const NEW_CARD = { lines: null, focus: null, color: null, cards: null };

function App() {
	const [params, setParams] = useQueryStates(cardSearchParsers);
	const queryClient = useQueryClient();

	const setQuery = useCallback(
		(q: string) => setParams({ q: q || null }),
		[setParams],
	);

	function pickSong(song: LrclibSong) {
		queryClient.setQueryData(["song", song.id], song);
		openSong(song.id);
	}

	function openSong(songId: number) {
		setParams({ ...NEW_CARD, songId }, { history: "push" });
		window.scrollTo({ top: 0 });
	}

	if (params.songId == null) {
		return (
			<main className="px-4 pt-16 pb-24 sm:px-6 sm:pt-24">
				<div className="mx-auto mb-10 max-w-2xl text-center">
					<h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
						Turn lyrics into cards
					</h1>
					<p className="mx-auto mt-4 max-w-md text-balance text-muted sm:text-lg">
						Find a song, tap the lines you love and download a card that's ready
						to post.
					</p>
				</div>
				<SongSearch
					query={params.q}
					onQueryChange={setQuery}
					onPick={pickSong}
				/>
				{!params.q && <RecentSongs onPick={openSong} />}
			</main>
		);
	}

	return (
		<SongView
			songId={params.songId}
			lines={params.lines}
			settings={{
				style: effectiveStyle(params),
				format: params.format,
				credits: params.credits,
				blur: params.blur,
				focus: params.focus,
				color: params.color,
				cards: params.cards,
			}}
			onLinesChange={(lines) =>
				setParams((prev) => ({
					lines,
					// A new, shorter quote starts as one card again.
					cards: Math.min(prev.cards, maxCardCount(lines.length)) as CardCount,
					focus:
						prev.focus !== null && lines.includes(prev.focus)
							? prev.focus
							: null,
				}))
			}
			onSettingsChange={(next) => setParams({ ...next, template: null })}
			onBack={() =>
				setParams({ ...NEW_CARD, songId: null }, { history: "push" })
			}
		/>
	);
}

function SongView({
	songId,
	lines,
	settings,
	onLinesChange,
	onSettingsChange,
	onBack,
}: {
	songId: number;
	lines: number[];
	settings: EditorSettings;
	onLinesChange: (lines: number[]) => void;
	onSettingsChange: (next: Partial<EditorSettings>) => void;
	onBack: () => void;
}) {
	const { data: song, isLoading, isError, refetch } = useSong(songId);
	const { data: art } = useAlbumArt(song);
	const rows = useMemo(() => parseLyrics(song), [song]);
	const groups = useMemo(() => selectedGroups(rows, lines), [rows, lines]);
	const cardOf = useMemo(() => {
		const cards = splitIntoCards(groups, settings.cards);
		if (cards.length < 2) return undefined;
		return new Map(
			cards.flatMap((card, i) =>
				card.flat().map((line) => [line.index, i + 1] as const),
			),
		);
	}, [groups, settings.cards]);
	const isDesktop = useMediaQuery("(min-width: 1024px)");
	const viewport = useViewportHeight();
	const [sheetOpen, setSheetOpen] = useState(false);
	const mounted = useMounted();

	useEffect(() => {
		if (song) document.title = `${song.trackName} · Verse`;
		return () => {
			document.title = "Verse";
		};
	}, [song]);

	useEffect(() => {
		if (song) rememberSong({ ...song, cover: art?.cover });
	}, [song, art]);

	if (isLoading) {
		return (
			<main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
				<div className="animate-pulse space-y-3">
					<div className="h-8 w-64 rounded-lg bg-hover" />
					<div className="h-4 w-40 rounded bg-hover" />
					<div className="mt-8 space-y-3">
						{[80, 65, 72, 50, 68].map((w) => (
							<div
								key={w}
								className="h-5 rounded bg-hover"
								style={{ width: `${w}%` }}
							/>
						))}
					</div>
				</div>
			</main>
		);
	}

	if (isError || !song) {
		return (
			<main className="mx-auto max-w-md px-4 py-24 text-center">
				<p className="text-lg text-ink">
					{isError ? "Couldn't load this song." : "We couldn't find this song."}
				</p>
				<div className="mt-6 flex justify-center gap-3">
					{isError && (
						<button
							type="button"
							onClick={() => refetch()}
							className="cursor-pointer rounded-xl bg-ink px-4 py-2 text-sm font-medium text-canvas"
						>
							Try again
						</button>
					)}
					<button
						type="button"
						onClick={onBack}
						className="cursor-pointer rounded-xl border border-line bg-surface px-4 py-2 text-sm font-medium text-ink"
					>
						Search songs
					</button>
				</div>
			</main>
		);
	}

	const shareUrl = mounted
		? buildCardShareUrl({ songId, lines, ...settings })
		: undefined;

	// Space the sticky panel needs besides the preview, so Download stays visible.
	const extraRows = [
		maxCardCount(lines.length) > 1,
		settings.style === "album" || settings.style === "tint",
		cardOf !== undefined,
	].filter(Boolean).length;
	const controlsHeight = 345 + extraRows * 52;

	const editor = (maxHeight: number) => (
		<CardEditor
			song={song}
			groups={groups}
			art={art ?? null}
			settings={settings}
			onSettingsChange={onSettingsChange}
			shareUrl={shareUrl}
			previewMaxHeight={maxHeight}
		/>
	);

	return (
		<main className="mx-auto max-w-6xl px-4 pt-6 pb-32 sm:px-6 lg:pb-16">
			<div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-14">
				<section className="min-w-0">
					<button
						type="button"
						onClick={onBack}
						className="-ml-2 flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-sm text-muted transition-colors hover:text-ink"
					>
						<ArrowLeft className="size-4" />
						Change song
					</button>

					<div className="mt-4 flex items-center gap-4">
						{art ? (
							<img
								src={art.cover}
								alt=""
								className="size-16 shrink-0 rounded-lg object-cover shadow-sm"
							/>
						) : (
							<div className="size-16 shrink-0 rounded-lg bg-hover" />
						)}
						<div className="min-w-0">
							<h1 className="truncate font-serif text-2xl font-medium tracking-tight text-ink sm:text-3xl">
								{song.trackName}
							</h1>
							<p className="truncate text-muted">
								{[song.artistName, song.albumName].filter(Boolean).join(" · ")}
							</p>
						</div>
					</div>

					<div className="sticky top-14 z-10 -mx-2 mt-6 mb-2 flex min-h-10 items-center justify-between gap-4 bg-canvas/90 px-2 py-2 backdrop-blur-md">
						<p className="text-sm text-muted">
							{lines.length === 0 ? (
								<>
									Tap lines to add them.
									<span className="hidden sm:inline">
										{" "}
										Shift-click selects a range.
									</span>
								</>
							) : (
								`${lines.length} ${lines.length === 1 ? "line" : "lines"} selected`
							)}
						</p>
						{lines.length > 0 && (
							<button
								type="button"
								onClick={() => onLinesChange([])}
								className="cursor-pointer rounded-md px-2 py-1 text-sm text-muted transition-colors hover:text-ink"
							>
								Clear
							</button>
						)}
					</div>

					<div className="-mx-3">
						<LyricsPicker
							rows={rows}
							selected={lines}
							onChange={onLinesChange}
							cardOf={cardOf}
						/>
					</div>
				</section>

				{isDesktop && (
					<aside className="hidden lg:block">
						<div className="sticky top-20">
							{editor(Math.max(280, Math.min(560, viewport - controlsHeight)))}
						</div>
					</aside>
				)}
			</div>

			{!isDesktop && lines.length > 0 && (
				<div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-canvas/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md">
					<button
						type="button"
						onClick={() => setSheetOpen(true)}
						className="animate-rise flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-ink font-medium text-canvas"
					>
						Preview card
						<span className="rounded-full bg-canvas/20 px-2 py-0.5 text-xs tabular-nums">
							{lines.length}
						</span>
					</button>
				</div>
			)}

			{!isDesktop && sheetOpen && (
				<div
					className="fixed inset-0 z-50 flex items-end"
					role="dialog"
					aria-modal="true"
					aria-label="Your card"
				>
					<button
						type="button"
						aria-label="Close"
						className="absolute inset-0 cursor-default bg-black/40"
						onClick={() => setSheetOpen(false)}
					/>
					<div className="animate-rise relative max-h-[94dvh] w-full overflow-y-auto rounded-t-3xl bg-canvas px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl">
						<div className="mb-3 flex items-center justify-between">
							<span className="text-sm font-medium text-ink">Your card</span>
							<button
								type="button"
								onClick={() => setSheetOpen(false)}
								aria-label="Close"
								className="flex size-9 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-hover hover:text-ink"
							>
								<X className="size-5" />
							</button>
						</div>
						{editor(Math.round(viewport * 0.5))}
					</div>
				</div>
			)}
		</main>
	);
}
