import { Link, useLocation } from "@tanstack/react-router";

export default function Header() {
	// The lyrics view shares the "/" path and is told apart by its song id.
	const isLanding = useLocation({
		select: ({ pathname, search }) =>
			pathname === "/" && !("songId" in search && search.songId != null),
	});

	return (
		<header className="sticky top-0 z-40 border-b border-line/70 bg-canvas/85 backdrop-blur-md">
			<nav className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
				<Link
					to="/"
					search={{}}
					className="flex items-center gap-2 rounded-md font-serif text-xl font-semibold tracking-tight text-ink"
				>
					<img src="/favicon.svg" alt="" className="size-6 rounded-md" />
					Verse
				</Link>
				{isLanding && (
					<a
						href="https://github.com/medanielmarques/verse"
						target="_blank"
						rel="noopener noreferrer"
						className="rounded-md text-sm text-muted transition-colors hover:text-ink"
					>
						GitHub
					</a>
				)}
			</nav>
		</header>
	);
}
