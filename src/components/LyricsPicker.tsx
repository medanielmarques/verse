import { useRef } from "react";
import { toast } from "#/components/Toast";
import { type LyricRow, linesBetween, linesInStanza } from "#/lib/lyrics";

export const MAX_LINES = 12;

interface LyricsPickerProps {
	rows: LyricRow[];
	selected: number[];
	onChange: (next: number[]) => void;
	/** When the quote is a carousel, the card number each line is on. */
	cardOf?: Map<number, number>;
}

function sorted(values: Iterable<number>) {
	return [...new Set(values)].sort((a, b) => a - b);
}

export function LyricsPicker({
	rows,
	selected,
	onChange,
	cardOf,
}: LyricsPickerProps) {
	const anchor = useRef<number | null>(null);
	const picked = new Set(selected);

	function commit(next: number[]) {
		if (next.length > MAX_LINES) {
			toast(`Cards read best with up to ${MAX_LINES} lines`);
			return;
		}
		onChange(sorted(next));
	}

	function handleLine(index: number, shiftKey: boolean) {
		if (shiftKey && anchor.current !== null) {
			commit([...selected, ...linesBetween(rows, anchor.current, index)]);
		} else if (picked.has(index)) {
			onChange(selected.filter((i) => i !== index));
		} else {
			commit([...selected, index]);
		}
		anchor.current = index;
	}

	function handleSection(stanza: number) {
		const lines = linesInStanza(rows, stanza);
		const allPicked = lines.length > 0 && lines.every((i) => picked.has(i));
		if (allPicked) {
			onChange(selected.filter((i) => !lines.includes(i)));
		} else {
			commit([...selected, ...lines]);
		}
	}

	if (rows.length === 0) {
		return (
			<p className="py-10 text-center text-muted">
				This song doesn't have lyrics yet.
			</p>
		);
	}

	return (
		<div className="select-none">
			{rows.map((row, i) => {
				const newStanza = i > 0 && row.stanza !== rows[i - 1].stanza;
				if (row.kind === "section") {
					return (
						<button
							key={`s-${row.index}`}
							type="button"
							onClick={() => handleSection(row.stanza)}
							title="Select this section"
							className={`block cursor-pointer rounded-md px-3 pb-1 text-left text-xs font-semibold tracking-wider text-faint uppercase transition-colors hover:text-ink ${newStanza ? "mt-7" : ""}`}
						>
							{row.label}
						</button>
					);
				}
				const isPicked = picked.has(row.index);
				const prev = rows[i - 1];
				const next = rows[i + 1];
				const joinsPrev =
					isPicked &&
					!newStanza &&
					prev?.kind === "line" &&
					picked.has(prev.index) &&
					cardOf?.get(prev.index) === cardOf?.get(row.index);
				const joinsNext =
					isPicked &&
					next?.kind === "line" &&
					next.stanza === row.stanza &&
					picked.has(next.index) &&
					cardOf?.get(next.index) === cardOf?.get(row.index);
				const card = cardOf?.get(row.index);
				// Every separate block names its card, so scattered lines are clear.
				const startsBlock = card !== undefined && !joinsPrev;
				const splitsStanza =
					startsBlock &&
					!newStanza &&
					prev?.kind === "line" &&
					picked.has(prev.index);
				return (
					<button
						key={`l-${row.index}`}
						type="button"
						aria-pressed={isPicked}
						onClick={(event) => handleLine(row.index, event.shiftKey)}
						className={`flex w-full cursor-pointer items-baseline justify-between gap-3 rounded-lg px-3 py-1.5 text-left text-[17px] leading-relaxed transition-colors sm:text-lg ${
							newStanza ? "mt-5" : splitsStanza ? "mt-2" : ""
						} ${joinsPrev ? "rounded-t-none" : ""} ${joinsNext ? "rounded-b-none" : ""} ${
							isPicked ? "bg-pick text-pick-ink" : "text-ink hover:bg-hover"
						}`}
					>
						<span className="min-w-0">{row.text}</span>
						{startsBlock && (
							<span className="shrink-0 text-xs font-medium opacity-70">
								Card {card}
							</span>
						)}
					</button>
				);
			})}
		</div>
	);
}
