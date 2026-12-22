import {
	createParser,
	parseAsArrayOf,
	parseAsBoolean,
	parseAsInteger,
	parseAsNumberLiteral,
	parseAsString,
	parseAsStringLiteral,
} from "nuqs";
import {
	CARD_BLURS,
	CARD_FORMAT_IDS,
	type CardBlur,
	type CardFormatId,
	type CardStyleId,
	getCardStyle,
} from "#/lib/card-styles";
import { CARD_COUNTS, type CardCount } from "#/lib/lyrics";
import { hexToRgb } from "#/lib/palette";

/** Accepts current style ids and the template names used by older links. */
const parseAsStyle = createParser<CardStyleId>({
	parse: (value) => getCardStyle(value).id,
	serialize: (value) => value,
});

const parseAsHexColor = createParser<string>({
	parse: (value) => (hexToRgb(value) ? value.toLowerCase() : null),
	serialize: (value) => value,
});

export const cardSearchParsers = {
	q: parseAsString.withDefault(""),
	songId: parseAsInteger,
	lines: parseAsArrayOf(parseAsInteger).withDefault([]),
	style: parseAsStyle.withDefault("paper"),
	format: parseAsStringLiteral(CARD_FORMAT_IDS).withDefault("square"),
	credits: parseAsBoolean.withDefault(true),
	blur: parseAsStringLiteral(CARD_BLURS).withDefault("soft"),
	/** How many cards the lines are split into. */
	cards: parseAsNumberLiteral(CARD_COUNTS).withDefault(1),
	/** Tint color picked from the cover; the main one when missing. */
	color: parseAsHexColor,
	/** Index of the highlighted line. */
	focus: parseAsInteger,
	/** Older links used ?template= for the card style. */
	template: parseAsString,
} as const;

export function effectiveStyle(params: {
	style: CardStyleId;
	template: string | null;
}): CardStyleId {
	return params.template ? getCardStyle(params.template).id : params.style;
}

export interface CardSettings {
	songId: number;
	lines: number[];
	style: CardStyleId;
	format: CardFormatId;
	credits: boolean;
	blur: CardBlur;
	focus: number | null;
	color: string | null;
	cards: CardCount;
}

function cardQuery(settings: Omit<CardSettings, "songId">) {
	const search = new URLSearchParams();
	if (settings.lines.length > 0) search.set("lines", settings.lines.join(","));
	if (settings.style !== "paper") search.set("style", settings.style);
	if (settings.format !== "square") search.set("format", settings.format);
	if (!settings.credits) search.set("credits", "false");
	if (settings.cards > 1) search.set("cards", String(settings.cards));
	if (settings.focus !== null && settings.lines.includes(settings.focus)) {
		search.set("focus", String(settings.focus));
	}
	if (settings.style === "album" && settings.blur !== "soft") {
		search.set("blur", settings.blur);
	}
	if (settings.style === "tint" && settings.color) {
		search.set("color", settings.color);
	}
	return search;
}

export function buildCardShareUrl(settings: CardSettings): string {
	if (typeof window === "undefined") return "";
	const qs = cardQuery(settings).toString();
	const base = `${window.location.origin}/card/${settings.songId}`;
	return qs ? `${base}?${qs}` : base;
}

export function buildEditUrl(settings: CardSettings) {
	const search = cardQuery(settings);
	search.set("songId", String(settings.songId));
	return `/?${search.toString()}`;
}
