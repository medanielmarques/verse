import {
	forwardRef,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import type { AlbumArt } from "#/lib/album-art";
import {
	CARD_FORMATS,
	type CardFormatId,
	type CardStyle,
	FONT_STACKS,
	type LookOptions,
	resolveLook,
} from "#/lib/card-styles";
import type { CardLine } from "#/lib/lyrics";

const useIsoLayoutEffect =
	typeof window === "undefined" ? useEffect : useLayoutEffect;

export interface CardProps {
	groups: CardLine[][];
	song: { trackName: string; artistName: string };
	style: CardStyle;
	format: CardFormatId;
	credits: boolean;
	art: AlbumArt | null;
	lookOptions?: LookOptions;
	/** Upper bound for the text size, so split cards match each other. */
	maxFont?: number;
	/** Reports the largest text size that fits this card. */
	onFit?: (fontSize: number) => void;
	/** Index of the line that stands out while the others fade back. */
	focus?: number | null;
	/** Makes the lines clickable. */
	onLineClick?: (index: number) => void;
}

/** Opacity of the other lines when one is highlighted. */
const FADED = 0.5;

/** Low enough that twelve long lines still fit a square card. */
const MIN_FONT = 22;

function useFontsReady() {
	const [ready, setReady] = useState(0);
	useEffect(() => {
		if (typeof document === "undefined" || !document.fonts) return;
		let active = true;
		const bump = () => active && setReady((n) => n + 1);
		document.fonts.ready.then(bump);
		document.fonts.addEventListener("loadingdone", bump);
		return () => {
			active = false;
			document.fonts.removeEventListener("loadingdone", bump);
		};
	}, []);
	return ready;
}

/**
 * The card at its real export size (1080px wide). Text size is fitted to the
 * space left after the credits, so short quotes read big and long ones still fit.
 */
export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
	{
		groups,
		song,
		style,
		format,
		credits,
		art,
		lookOptions,
		maxFont,
		onFit,
		focus,
		onLineClick,
	},
	ref,
) {
	const size = CARD_FORMATS[format];
	const look = resolveLook(style, art, lookOptions);
	const [scrimTop, scrimBottom] = look.scrim ?? [0.38, 0.55];
	const boxRef = useRef<HTMLDivElement>(null);
	const textRef = useRef<HTMLDivElement>(null);
	const fontsReady = useFontsReady();
	const [fitted, setFitted] = useState(72);
	const fontSize = Math.min(fitted, maxFont ?? fitted);
	const [breakWords, setBreakWords] = useState(false);

	const isStory = format === "story";
	const padX = 88;
	const padY = isStory ? 240 : 88;
	const center = style.align === "center";
	const text = groups
		.map((group) => group.map((line) => line.text).join("\n"))
		.join("\n\n");
	const hasFocus = groups.some((group) =>
		group.some((line) => line.index === focus),
	);

	// Refit when the text, layout or loaded fonts change.
	useIsoLayoutEffect(() => {
		const box = boxRef.current;
		const content = textRef.current;
		if (!box || !content) return;
		const max = Math.round((isStory ? 112 : 104) * (style.scale ?? 1));
		const fits = (px: number, wrapAnywhere: boolean) => {
			content.style.fontSize = `${px}px`;
			content.style.overflowWrap = wrapAnywhere ? "anywhere" : "normal";
			return (
				content.scrollHeight <= box.clientHeight + 1 &&
				content.scrollWidth <= box.clientWidth + 1
			);
		};
		let low = MIN_FONT;
		let high = max;
		let best = MIN_FONT;
		while (low <= high) {
			const mid = Math.floor((low + high) / 2);
			if (fits(mid, false)) {
				best = mid;
				low = mid + 1;
			} else {
				high = mid - 1;
			}
		}
		// A single very long word can't fit without breaking it.
		const needsBreak = !fits(best, false);
		setBreakWords(needsBreak);
		setFitted(best);
		onFit?.(best);
		content.style.fontSize = `${Math.min(best, maxFont ?? best)}px`;
		content.style.overflowWrap = needsBreak ? "anywhere" : "normal";
	}, [text, style.id, format, credits, fontsReady, art]);

	return (
		<div
			ref={ref}
			style={{
				position: "relative",
				width: size.width,
				height: size.height,
				overflow: "hidden",
				background: look.background,
				color: look.text,
				fontFamily: FONT_STACKS[style.font],
			}}
		>
			{look.backdrop && (
				<>
					<img
						src={look.backdrop}
						alt=""
						style={{
							position: "absolute",
							inset: 0,
							width: "100%",
							height: "100%",
							objectFit: "cover",
						}}
					/>
					<div
						style={{
							position: "absolute",
							inset: 0,
							background: `linear-gradient(180deg, rgba(0,0,0,${scrimTop}) 0%, rgba(0,0,0,${scrimBottom}) 100%)`,
						}}
					/>
				</>
			)}
			<div
				style={{
					position: "absolute",
					inset: 0,
					padding: `${padY}px ${padX}px`,
					display: "flex",
					flexDirection: "column",
					gap: 64,
				}}
			>
				<div
					ref={boxRef}
					style={{
						flex: 1,
						minHeight: 0,
						display: "flex",
						alignItems: "center",
						justifyContent: center ? "center" : "flex-start",
					}}
				>
					<div
						ref={textRef}
						style={{
							width: "100%",
							fontSize,
							lineHeight: style.lineHeight,
							fontWeight: style.weight,
							textAlign: center ? "center" : "left",
							textTransform: style.uppercase ? "uppercase" : "none",
							letterSpacing: style.uppercase ? "0.01em" : "-0.015em",
							overflowWrap: breakWords ? "anywhere" : "normal",
							textWrap: "pretty",
							display: "flex",
							flexDirection: "column",
							gap: "1.1em",
						}}
					>
						{groups.map((group, i) => (
							<div
								// biome-ignore lint/suspicious/noArrayIndexKey: groups have no stable id and never reorder
								key={i}
								style={{
									display: "flex",
									flexDirection: "column",
									gap: "0.5em",
								}}
							>
								{group.map((line) => {
									const opacity = hasFocus && line.index !== focus ? FADED : 1;
									if (!onLineClick) {
										return (
											<p key={line.index} style={{ margin: 0, opacity }}>
												{line.text}
											</p>
										);
									}
									return (
										<button
											key={line.index}
											type="button"
											aria-pressed={line.index === focus}
											onClick={() => onLineClick(line.index)}
											style={{
												display: "block",
												width: "100%",
												margin: 0,
												padding: 0,
												border: 0,
												background: "none",
												color: "inherit",
												font: "inherit",
												letterSpacing: "inherit",
												textAlign: "inherit",
												textTransform: "inherit",
												cursor: "pointer",
												opacity,
											}}
										>
											{line.text}
										</button>
									);
								})}
							</div>
						))}
					</div>
				</div>

				{credits && (
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: center ? "center" : "flex-start",
							gap: 28,
							fontFamily: FONT_STACKS.sans,
							textAlign: center ? "center" : "left",
							flexShrink: 0,
						}}
					>
						{art && !center && (
							<img
								src={art.cover}
								alt=""
								style={{
									width: 96,
									height: 96,
									borderRadius: 14,
									objectFit: "cover",
									flexShrink: 0,
									boxShadow: "0 6px 20px rgba(0,0,0,0.18)",
								}}
							/>
						)}
						<div style={{ minWidth: 0, maxWidth: "100%" }}>
							<div
								style={{
									fontSize: 34,
									fontWeight: 650,
									lineHeight: 1.2,
									whiteSpace: "nowrap",
									overflow: "hidden",
									textOverflow: "ellipsis",
								}}
							>
								{song.trackName}
							</div>
							<div
								style={{
									fontSize: 30,
									fontWeight: 450,
									lineHeight: 1.3,
									color: look.muted,
									whiteSpace: "nowrap",
									overflow: "hidden",
									textOverflow: "ellipsis",
								}}
							>
								{song.artistName}
							</div>
						</div>
					</div>
				)}
			</div>
		</div>
	);
});
