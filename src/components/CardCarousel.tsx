import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useRef } from "react";

interface CardCarouselProps {
	/** One entry per card. A single card renders without any controls. */
	slides: ReactNode[];
	page: number;
	onPageChange: (page: number) => void;
}

/** Swipeable row of cards. All of them stay mounted so they can be exported. */
export function CardCarousel({
	slides,
	page,
	onPageChange,
}: CardCarouselProps) {
	const trackRef = useRef<HTMLDivElement>(null);
	const many = slides.length > 1;

	function goTo(next: number) {
		const track = trackRef.current;
		track?.scrollTo({ left: next * track.clientWidth, behavior: "smooth" });
	}

	return (
		<div>
			{/* The extra padding keeps the card shadow from being clipped. */}
			<div
				ref={trackRef}
				onScroll={(event) => {
					const { scrollLeft, clientWidth } = event.currentTarget;
					if (clientWidth) onPageChange(Math.round(scrollLeft / clientWidth));
				}}
				className={`-mx-4 -mt-2 -mb-8 flex pt-2 pb-8 ${
					many
						? "snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
						: ""
				}`}
			>
				{slides.map((slide, i) => (
					<div
						// biome-ignore lint/suspicious/noArrayIndexKey: slides are identified by their position
						key={i}
						className="w-full shrink-0 snap-center snap-always px-4"
					>
						{slide}
					</div>
				))}
			</div>
			{many && (
				<div className="relative mt-3 flex items-center justify-center gap-2">
					<ArrowButton
						label="Previous card"
						disabled={page === 0}
						onClick={() => goTo(page - 1)}
					>
						<ChevronLeft className="size-4" />
					</ArrowButton>
					<span
						className="min-w-12 text-center text-sm text-muted tabular-nums"
						aria-live="polite"
					>
						{page + 1} of {slides.length}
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
