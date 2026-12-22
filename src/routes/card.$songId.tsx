import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryStates } from "nuqs";
import { useMemo } from "react";
import { CardEditor } from "#/components/CardEditor";
import {
	buildEditUrl,
	cardSearchParsers,
	effectiveStyle,
} from "#/lib/card-search-params";
import { useViewportHeight } from "#/lib/hooks";
import { parseLyrics, selectedGroups } from "#/lib/lyrics";
import { useAlbumArt, useSong } from "#/lib/queries";

export const Route = createFileRoute("/card/$songId")({
	component: CardRoute,
});

function Message({ children }: { children: React.ReactNode }) {
	return (
		<main className="mx-auto max-w-md px-4 py-24 text-center">
			<p className="text-lg text-ink">{children}</p>
			<Link
				to="/"
				className="mt-6 inline-flex rounded-xl bg-ink px-4 py-2 text-sm font-medium text-canvas"
			>
				Make a card
			</Link>
		</main>
	);
}

function CardRoute() {
	const { songId: songIdParam } = Route.useParams();
	const songId = Number.parseInt(songIdParam, 10);
	const [params] = useQueryStates(cardSearchParsers);
	const { lines, format, credits, blur, focus, color, cards } = params;
	const style = effectiveStyle(params);
	const valid = Number.isFinite(songId);
	const { data: song, isLoading, isError } = useSong(valid ? songId : null);
	const { data: art } = useAlbumArt(song);
	const rows = useMemo(() => parseLyrics(song), [song]);
	const groups = useMemo(() => selectedGroups(rows, lines), [rows, lines]);
	const viewport = useViewportHeight();

	if (!valid) return <Message>This link doesn't point to a song.</Message>;
	if (isLoading) {
		return (
			<main className="flex justify-center px-4 py-16">
				<div className="aspect-square w-full max-w-md animate-pulse rounded-xl bg-hover" />
			</main>
		);
	}
	if (isError) return <Message>Couldn't load this card right now.</Message>;
	if (!song) return <Message>We couldn't find this song.</Message>;
	if (groups.length === 0) {
		return <Message>This card doesn't have any lines yet.</Message>;
	}

	return (
		<main className="mx-auto flex max-w-md flex-col gap-6 px-4 pt-8 pb-16">
			<CardEditor
				song={song}
				groups={groups}
				art={art ?? null}
				settings={{ style, format, credits, blur, focus, color, cards }}
				previewMaxHeight={Math.max(320, viewport - 260)}
				readOnly
			/>
			<a
				href={buildEditUrl({
					songId,
					lines,
					style,
					format,
					credits,
					blur,
					focus,
					color,
					cards,
				})}
				className="text-center text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
			>
				Edit this card or make your own
			</a>
		</main>
	);
}
