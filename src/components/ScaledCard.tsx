import { forwardRef, useEffect, useRef, useState } from "react";
import { Card, type CardProps } from "#/components/Card";
import { CARD_FORMATS } from "#/lib/card-styles";

interface ScaledCardProps extends CardProps {
	/** Upper bound for the preview height in CSS pixels. */
	maxHeight?: number;
	className?: string;
}

/** Shows the full-size card scaled down to fit its container. */
export const ScaledCard = forwardRef<HTMLDivElement, ScaledCardProps>(
	function ScaledCard({ maxHeight, className, ...card }, ref) {
		const frameRef = useRef<HTMLDivElement>(null);
		const [width, setWidth] = useState(0);
		const size = CARD_FORMATS[card.format];

		useEffect(() => {
			const frame = frameRef.current;
			if (!frame) return;
			const observer = new ResizeObserver(([entry]) =>
				setWidth(entry.contentRect.width),
			);
			observer.observe(frame);
			return () => observer.disconnect();
		}, []);

		const scale = width
			? Math.min(
					width / size.width,
					maxHeight ? maxHeight / size.height : Number.POSITIVE_INFINITY,
				)
			: 0;

		return (
			<div
				ref={frameRef}
				className={`flex w-full justify-center ${className ?? ""}`}
			>
				<div
					className="relative overflow-hidden rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.06),0_12px_40px_-12px_rgba(0,0,0,0.25)] ring-1 ring-black/5 transition-[width,height] duration-300 dark:ring-white/10"
					style={{
						width: size.width * scale,
						height: size.height * scale,
						visibility: scale ? "visible" : "hidden",
					}}
				>
					<div
						style={{
							transform: `scale(${scale})`,
							transformOrigin: "top left",
							width: size.width,
							height: size.height,
						}}
					>
						<Card ref={ref} {...card} />
					</div>
				</div>
			</div>
		);
	},
);
