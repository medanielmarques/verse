import {
	Check,
	Copy,
	Download,
	GalleryHorizontalEnd,
	Link2,
	Loader2,
	Share,
} from "lucide-react";
import { useRef, useState } from "react";
import { CardCarousel } from "#/components/CardCarousel";
import { ScaledCard } from "#/components/ScaledCard";
import { toast } from "#/components/Toast";
import type { AlbumArt } from "#/lib/album-art";
import {
	CARD_BLURS,
	CARD_FORMATS,
	CARD_STYLES,
	type CardBlur,
	type CardFormatId,
	type CardStyleId,
	FONT_STACKS,
	getCardStyle,
	resolveLook,
	tintFromColor,
} from "#/lib/card-styles";
import {
	canCopyImage,
	canShareFiles,
	copyImage,
	downloadImages,
	renderCard,
	shareImages,
} from "#/lib/export-card";
import { useMounted } from "#/lib/hooks";
import {
	type CardCount,
	type CardLine,
	cardFileName,
	maxCardCount,
	splitIntoCards,
} from "#/lib/lyrics";
import { rgbToHex } from "#/lib/palette";

export interface EditorSettings {
	style: CardStyleId;
	format: CardFormatId;
	credits: boolean;
	blur: CardBlur;
	focus: number | null;
	color: string | null;
	cards: CardCount;
}

interface CardEditorProps {
	song: { trackName: string; artistName: string };
	groups: CardLine[][];
	art: AlbumArt | null;
	settings: EditorSettings;
	onSettingsChange?: (next: Partial<EditorSettings>) => void;
	shareUrl?: string;
	previewMaxHeight: number;
	/** Hides the style and format controls, as on a shared card page. */
	readOnly?: boolean;
}

/** Below this size (on a 1080px card) text gets hard to read on a phone. */
const SMALL_TEXT = 38;

type Busy = "download" | "copy" | "share" | null;

export function CardEditor({
	song,
	groups,
	art,
	settings,
	onSettingsChange,
	shareUrl,
	previewMaxHeight,
	readOnly = false,
}: CardEditorProps) {
	const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
	const [currentPage, setPage] = useState(0);
	const [fits, setFits] = useState<Record<number, number>>({});
	const [busy, setBusy] = useState<Busy>(null);
	const [linkCopied, setLinkCopied] = useState(false);
	const style = getCardStyle(settings.style);
	const size = CARD_FORMATS[settings.format];
	const empty = groups.length === 0;
	const lineCount = groups.reduce((total, group) => total + group.length, 0);
	const editable = !readOnly && onSettingsChange !== undefined;
	const canHighlight = editable && lineCount > 1;
	const hasFocus = groups.some((group) =>
		group.some((line) => line.index === settings.focus),
	);
	const maxCards = maxCardCount(lineCount);
	const cards = splitIntoCards(groups, settings.cards);
	const cardCount = cards.length;
	const isCarousel = cardCount > 1;
	const page = Math.min(currentPage, cardCount - 1);
	// Split cards share the smallest size so they look like one set.
	const textSize = Math.min(...cards.map((_, i) => fits[i] ?? 72));
	const cramped =
		editable && !empty && textSize / (style.scale ?? 1) < SMALL_TEXT;
	const mounted = useMounted();
	const share = mounted && canShareFiles();
	const copy = mounted && canCopyImage();

	function render(index: number) {
		const node = cardRefs.current[index];
		if (!node) throw new Error("Card not ready");
		return renderCard(node, size);
	}

	async function renderAll() {
		const images = [];
		for (let i = 0; i < cardCount; i++) {
			const fileName = cardFileName(song, cardCount > 1 ? i + 1 : undefined);
			images.push({ blob: await render(i), fileName });
		}
		return images;
	}

	async function run(kind: Exclude<Busy, null>, task: () => Promise<void>) {
		if (busy) return;
		setBusy(kind);
		try {
			await task();
		} catch (error) {
			if (error instanceof DOMException && error.name === "AbortError") return;
			console.error(error);
			toast(
				kind === "copy"
					? "Couldn't copy the image. Try downloading it."
					: "Something went wrong. Please try again.",
				"error",
			);
		} finally {
			setBusy(null);
		}
	}

	const handleDownload = () =>
		run("download", async () => downloadImages(await renderAll()));

	const handleCopy = () =>
		run("copy", async () => {
			await copyImage(render(page));
			toast(cardCount > 1 ? `Card ${page + 1} copied` : "Image copied");
		});

	const handleShare = () =>
		run("share", async () =>
			shareImages(await renderAll(), `${song.trackName} by ${song.artistName}`),
		);

	async function handleCopyLink() {
		if (!shareUrl) return;
		try {
			await navigator.clipboard.writeText(shareUrl);
			setLinkCopied(true);
			toast("Link copied");
			setTimeout(() => setLinkCopied(false), 1600);
		} catch {
			toast("Couldn't copy the link", "error");
		}
	}

	return (
		<div className="flex flex-col gap-5">
			{empty ? (
				<div
					className="mx-auto flex w-full items-center justify-center rounded-xl border border-dashed border-line bg-surface/60 p-8 text-center text-sm text-muted"
					style={{
						aspectRatio: `${size.width} / ${size.height}`,
						maxHeight: previewMaxHeight,
						maxWidth: (previewMaxHeight * size.width) / size.height,
					}}
				>
					Tap the lines you love.
					<br />
					They'll show up here.
				</div>
			) : (
				<CardCarousel
					maxCardWidth={(previewMaxHeight * size.width) / size.height}
					page={page}
					onPageChange={setPage}
					slides={cards.map((cardGroups, i) => (
						<ScaledCard
							// biome-ignore lint/suspicious/noArrayIndexKey: cards are identified by their position
							key={i}
							ref={(node) => {
								cardRefs.current[i] = node;
							}}
							groups={cardGroups}
							song={song}
							style={style}
							format={settings.format}
							credits={settings.credits}
							art={art}
							lookOptions={settings}
							maxFont={textSize}
							onFit={(size) =>
								setFits((prev) =>
									prev[i] === size ? prev : { ...prev, [i]: size },
								)
							}
							focus={lineCount > 1 ? settings.focus : null}
							onLineClick={
								canHighlight
									? (index) =>
											onSettingsChange({
												focus: index === settings.focus ? null : index,
											})
									: undefined
							}
							maxHeight={previewMaxHeight}
						/>
					))}
				/>
			)}

			{editable && maxCards > 1 && (
				<div className="-mt-1 flex flex-wrap items-center justify-center gap-2">
					{!isCarousel && (
						<SuggestionButton onClick={() => onSettingsChange({ cards: 2 })}>
							<GalleryHorizontalEnd className="size-3.5" />
							Split into a carousel
						</SuggestionButton>
					)}
					{isCarousel && maxCards > 2 && (
						<SuggestionButton
							onClick={() => onSettingsChange({ cards: cardCount > 2 ? 2 : 3 })}
						>
							Use {cardCount > 2 ? 2 : 3} cards
						</SuggestionButton>
					)}
					{isCarousel && (
						<SuggestionButton onClick={() => onSettingsChange({ cards: 1 })}>
							Back to one card
						</SuggestionButton>
					)}
				</div>
			)}

			{cramped && (
				<div className="-mt-1 flex flex-wrap items-center justify-center gap-2 text-center text-xs text-muted">
					<span>That's a lot of text for this size.</span>
					{settings.format === "square" && (
						<SuggestionButton
							onClick={() => onSettingsChange({ format: "portrait" })}
						>
							Use Post
						</SuggestionButton>
					)}
				</div>
			)}

			{canHighlight && !hasFocus && !cramped && (
				<p className="-mt-2 text-center text-xs text-muted">
					Tap a line on the card to highlight it.
				</p>
			)}

			{!readOnly && onSettingsChange && (
				<div className="flex flex-col gap-4">
					<fieldset className="m-0 grid min-w-0 grid-cols-5 gap-2 border-0 p-0">
						<legend className="sr-only">Card style</legend>
						{CARD_STYLES.map((option) => {
							const look = resolveLook(option, art, settings);
							const selected = option.id === settings.style;
							return (
								<button
									key={option.id}
									type="button"
									aria-pressed={selected}
									onClick={() => onSettingsChange({ style: option.id })}
									className="group flex cursor-pointer flex-col items-center gap-1.5"
								>
									<span
										className={`relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg text-lg ring-offset-2 ring-offset-canvas transition-shadow ${
											selected
												? "ring-2 ring-ink"
												: "ring-1 ring-line group-hover:ring-faint"
										}`}
										style={{
											background: look.background,
											color: look.text,
											fontFamily: FONT_STACKS[option.font],
											fontWeight: option.weight,
										}}
									>
										{look.backdrop && (
											<img
												src={look.backdrop}
												alt=""
												className="absolute inset-0 size-full object-cover brightness-[0.6]"
											/>
										)}
										<span className="relative">
											{option.uppercase ? "AA" : "Aa"}
										</span>
									</span>
									<span
										className={`text-xs ${selected ? "font-medium text-ink" : "text-muted"}`}
									>
										{option.name}
									</span>
								</button>
							);
						})}
					</fieldset>

					{settings.style === "album" && art && (
						<ChoiceRow
							label="Cover blur"
							options={CARD_BLURS}
							value={settings.blur}
							onChange={(blur) => onSettingsChange({ blur })}
						/>
					)}

					{settings.style === "tint" && art && art.palette.length > 1 && (
						<fieldset className="m-0 flex min-w-0 items-center justify-between gap-3 border-0 p-0">
							<legend className="sr-only">Cover color</legend>
							<span aria-hidden className="text-sm text-muted">
								Cover color
							</span>
							<div className="flex gap-3 py-1 pr-1">
								{art.palette.map((color, i) => {
									const hex = rgbToHex(color);
									const selected = settings.color
										? settings.color === hex
										: i === 0;
									return (
										<button
											key={hex}
											type="button"
											aria-pressed={selected}
											aria-label={`Color ${i + 1}`}
											onClick={() =>
												onSettingsChange({ color: i === 0 ? null : hex })
											}
											className={`size-7 cursor-pointer rounded-full ring-offset-2 ring-offset-canvas transition-shadow ${
												selected
													? "ring-2 ring-ink"
													: "ring-1 ring-line hover:ring-faint"
											}`}
											style={{ background: tintFromColor(color).background }}
										/>
									);
								})}
							</div>
						</fieldset>
					)}

					<div className="flex items-center gap-3">
						<fieldset className="m-0 grid min-w-0 flex-1 grid-cols-3 rounded-lg border-0 bg-hover p-1">
							<legend className="sr-only">Card size</legend>
							{Object.values(CARD_FORMATS).map((option) => {
								const selected = option.id === settings.format;
								return (
									<button
										key={option.id}
										type="button"
										aria-pressed={selected}
										onClick={() => onSettingsChange({ format: option.id })}
										title={`${option.ratio}, ${option.width}×${option.height}`}
										className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-sm transition-colors ${
											selected
												? "bg-surface font-medium text-ink shadow-sm"
												: "text-muted hover:text-ink"
										}`}
									>
										<span
											aria-hidden
											className="h-3.5 rounded-[2px] border-[1.5px] border-current"
											style={{
												aspectRatio: `${option.width} / ${option.height}`,
											}}
										/>
										{option.name}
									</button>
								);
							})}
						</fieldset>
						<label className="flex shrink-0 cursor-pointer items-center gap-2 text-sm text-muted">
							<input
								type="checkbox"
								checked={settings.credits}
								onChange={(event) =>
									onSettingsChange({ credits: event.target.checked })
								}
								className="peer sr-only"
							/>
							<span
								aria-hidden
								className="relative h-5 w-9 rounded-full bg-line transition-colors peer-checked:bg-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-surface after:shadow-sm after:transition-transform peer-checked:after:translate-x-4"
							/>
							Credit
						</label>
					</div>
				</div>
			)}

			<div className="flex gap-2">
				<button
					type="button"
					onClick={handleDownload}
					disabled={empty || busy !== null}
					className="flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-ink px-4 font-medium text-canvas transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
				>
					{busy === "download" ? (
						<Loader2 className="size-4 animate-spin" />
					) : (
						<Download className="size-4" />
					)}
					{cardCount > 1 ? `Download ${cardCount} images` : "Download"}
				</button>
				{share ? (
					<IconButton
						label={cardCount > 1 ? "Share images" : "Share image"}
						onClick={handleShare}
						disabled={empty || busy !== null}
						busy={busy === "share"}
					>
						<Share className="size-4" />
					</IconButton>
				) : (
					copy && (
						<IconButton
							label={cardCount > 1 ? "Copy this card" : "Copy image"}
							onClick={handleCopy}
							disabled={empty || busy !== null}
							busy={busy === "copy"}
						>
							<Copy className="size-4" />
						</IconButton>
					)
				)}
				{shareUrl && (
					<IconButton
						label="Copy link"
						onClick={handleCopyLink}
						disabled={empty}
					>
						{linkCopied ? (
							<Check className="size-4" />
						) : (
							<Link2 className="size-4" />
						)}
					</IconButton>
				)}
			</div>
		</div>
	);
}

function SuggestionButton({
	onClick,
	children,
}: {
	onClick: () => void;
	children: React.ReactNode;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			className="flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-hover"
		>
			{children}
		</button>
	);
}

/** A labeled row with a few exclusive options. */
function ChoiceRow<T extends string | number>({
	label,
	options,
	value,
	onChange,
}: {
	label: string;
	options: readonly T[];
	value: T;
	onChange: (value: T) => void;
}) {
	return (
		<fieldset className="m-0 flex min-w-0 items-center justify-between gap-3 border-0 p-0">
			<legend className="sr-only">{label}</legend>
			<span aria-hidden className="text-sm text-muted">
				{label}
			</span>
			<div className="grid auto-cols-fr grid-flow-col rounded-lg bg-hover p-1">
				{options.map((option) => (
					<button
						key={option}
						type="button"
						aria-pressed={option === value}
						onClick={() => onChange(option)}
						className={`cursor-pointer rounded-md px-4 py-1 text-sm capitalize transition-colors ${
							option === value
								? "bg-surface font-medium text-ink shadow-sm"
								: "text-muted hover:text-ink"
						}`}
					>
						{option}
					</button>
				))}
			</div>
		</fieldset>
	);
}

function IconButton({
	label,
	onClick,
	disabled,
	busy,
	children,
}: {
	label: string;
	onClick: () => void;
	disabled?: boolean;
	busy?: boolean;
	children: React.ReactNode;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			disabled={disabled}
			aria-label={label}
			title={label}
			className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface text-ink transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-40"
		>
			{busy ? <Loader2 className="size-4 animate-spin" /> : children}
		</button>
	);
}
