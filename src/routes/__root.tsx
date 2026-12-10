import type { QueryClient } from "@tanstack/react-query";
import {
	createRootRouteWithContext,
	HeadContent,
	Scripts,
} from "@tanstack/react-router";
import { Analytics } from "@vercel/analytics/react";
import { NuqsAdapter } from "nuqs/adapters/tanstack-router";
import { lazy, Suspense } from "react";
import Header from "#/components/Header";
import { Toaster } from "#/components/Toast";
import TanStackQueryProvider from "#/integrations/tanstack-query/root-provider";
import appCss from "#/styles.css?url";

interface MyRouterContext {
	queryClient: QueryClient;
}

const DESCRIPTION =
	"Find a song, tap the lines you love and download a lyric card that's ready to post.";

const Devtools = import.meta.env.DEV
	? lazy(() => import("#/integrations/tanstack-query/devtools-panel"))
	: () => null;

export const Route = createRootRouteWithContext<MyRouterContext>()({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{
				name: "viewport",
				content: "width=device-width, initial-scale=1, viewport-fit=cover",
			},
			{ title: "Verse · Turn lyrics into cards" },
			{ name: "description", content: DESCRIPTION },
			{
				name: "theme-color",
				content: "#FAF9F7",
				media: "(prefers-color-scheme: light)",
			},
			{
				name: "theme-color",
				content: "#121110",
				media: "(prefers-color-scheme: dark)",
			},
			{ property: "og:title", content: "Verse · Turn lyrics into cards" },
			{ property: "og:description", content: DESCRIPTION },
			{ property: "og:type", content: "website" },
		],
		links: [
			{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
			{ rel: "manifest", href: "/manifest.json" },
			{ rel: "stylesheet", href: appCss },
		],
	}),
	shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en" suppressHydrationWarning>
			<head>
				<HeadContent />
			</head>
			<body className="min-h-dvh bg-canvas font-sans text-ink antialiased">
				<TanStackQueryProvider>
					<NuqsAdapter>
						<Header />
						{children}
						<Toaster />
						<Suspense>
							<Devtools />
						</Suspense>
					</NuqsAdapter>
				</TanStackQueryProvider>
				<Analytics />
				<Scripts />
			</body>
		</html>
	);
}
