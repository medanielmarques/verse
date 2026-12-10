import { useSyncExternalStore } from "react";

type Toast = { id: number; message: string; tone: "default" | "error" };

let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function emit() {
	for (const listener of listeners) listener();
}

export function toast(message: string, tone: Toast["tone"] = "default") {
	current = { id: Date.now(), message, tone };
	emit();
	clearTimeout(timer);
	timer = setTimeout(() => {
		current = null;
		emit();
	}, 2200);
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

export function Toaster() {
	const item = useSyncExternalStore(
		subscribe,
		() => current,
		() => null,
	);
	return (
		<div
			aria-live="polite"
			className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4"
		>
			{item && (
				<div
					key={item.id}
					className={`animate-rise rounded-full px-4 py-2 text-sm font-medium shadow-lg ${
						item.tone === "error"
							? "bg-red-600 text-white"
							: "bg-ink text-canvas"
					}`}
				>
					{item.message}
				</div>
			)}
		</div>
	);
}
