import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useRef } from "react";

interface CardCarouselProps {
	/** One entry per card. A single card renders without any controls. */
	slides: ReactNode[];
	/** Widest a card can be without going over the preview height. */
	maxCardWidth: number;
	page: number;
	onPageChange: (page: number) => void;
}

const GAP = 12;

/**
 * Swipeable row of cards where the neighbors peek in from the sides. All of
 * them stay mounted so they can be exported.
 */
export function CardCarousel({
	slides,
	maxCardWidth,
	page,
	onPageChange,
}: CardCarouselProps) {
	const trackRef = useRef<HTMLDivElement>(null);
	const slideRef = useRef<HTMLDivElement>(null);
	const many = slides.length > 1;
	const slideWidth = `min(84%, ${maxCardWidth}px)`;
	// Lets the first and last cards sit in the middle too.
	const edge = many && (
		<div
			aria-hidden
			className="shrink-0"
			style={{ width: `calc((100% - ${slideWidth}) / 2 - ${GAP}px)` }}
		/>
	);

	function step() {
		return (slideRef.current?.offsetWidth ?? 0) + GAP;
	}

	function goTo(next: number) {
		trackRef.current?.scrollTo({ left: next * step(), behavior: "smooth" });
	}

	return (
		<div>
			{/* The extra padding keeps the card shadow from being clipped. */}
			<div
				ref={trackRef}
				onScroll={(event) => {
					const next = Math.round(event.currentTarget.scrollLeft / step());
					onPageChange(Math.max(0, Math.min(next, slides.length - 1)));
				}}
				style={{ gap: many ? GAP : undefined }}
				className={`-mx-4 -mt-2 -mb-8 flex pt-2 pb-8 ${
					many
						? "snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
						: ""
				}`}
			>
				{edge}
				{slides.map((slide, i) => (
					<div
						// biome-ignore lint/suspicious/noArrayIndexKey: slides are identified by their position
						key={i}
						ref={i === 0 ? slideRef : undefined}
						onClickCapture={(event) => {
							// Clicking a card that peeks in brings it to the middle.
							if (i === page) return;
							event.stopPropagation();
							goTo(i);
						}}
						style={{ width: many ? slideWidth : undefined }}
						className={
							many
								? `shrink-0 snap-center snap-always transition-opacity ${i === page ? "" : "opacity-50"}`
								: "w-full px-4"
						}
					>
						{slide}
					</div>
				))}
				{edge}
			</div>
			{many && (
				<div className="relative mt-3 flex items-center justify-center gap-1">
					<ArrowButton
						label="Previous card"
						disabled={page === 0}
						onClick={() => goTo(page - 1)}
					>
						<ChevronLeft className="size-4" />
					</ArrowButton>
					<span
						className="min-w-24 text-center text-sm text-muted tabular-nums"
						aria-live="polite"
					>
						Card {page + 1} of {slides.length}
					</span>
					<ArrowButton
						label="Next card"
						disabled={page === slides.length - 1}
						onClick={() => goTo(page + 1)}
					>
						<ChevronRight className="size-4" />
					</ArrowButton>
				</div>
			)}
		</div>
	);
}

function ArrowButton({
	label,
	disabled,
	onClick,
	children,
}: {
	label: string;
	disabled: boolean;
	onClick: () => void;
	children: ReactNode;
}) {
	return (
		<button
			type="button"
			aria-label={label}
			disabled={disabled}
			onClick={onClick}
			className="flex size-8 cursor-pointer items-center justify-center rounded-full text-ink transition-colors hover:bg-hover disabled:cursor-default disabled:opacity-30"
		>
			{children}
		</button>
	);
}
