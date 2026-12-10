import { useEffect, useState, useSyncExternalStore } from "react";

export function useMediaQuery(query: string, serverValue = false) {
	return useSyncExternalStore(
		(onChange) => {
			const list = window.matchMedia(query);
			list.addEventListener("change", onChange);
			return () => list.removeEventListener("change", onChange);
		},
		() => window.matchMedia(query).matches,
		() => serverValue,
	);
}

export function useViewportHeight(fallback = 800) {
	return useSyncExternalStore(
		(onChange) => {
			window.addEventListener("resize", onChange);
			return () => window.removeEventListener("resize", onChange);
		},
		() => window.innerHeight,
		() => fallback,
	);
}

/** True after hydration, for features that only exist in the browser. */
export function useMounted() {
	const [mounted, setMounted] = useState(false);
	useEffect(() => setMounted(true), []);
	return mounted;
}
