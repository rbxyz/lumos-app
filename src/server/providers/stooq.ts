import type { IPriceFeed, PriceQuote } from "./types";

function toStooqSymbol(ticker: string): string {
	const t = ticker.trim().toLowerCase();
	if (!t.endsWith(".sa")) return `${t}.sa`;
	return t;
}

function parseCsv(csv: string): PriceQuote[] {
	const lines = csv.trim().split(/\r?\n/);
	const rows = lines.slice(1); // header: Date,Open,High,Low,Close,Volume
	return rows
		.map((line) => line.split(","))
		.filter((cols) => cols.length >= 6)
		.map(([d, o, h, l, c, v]) => {
			const dt = new Date(d);
			return {
				date: new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()),
				open: o ? Number(o) : null,
				high: h ? Number(h) : null,
				low: l ? Number(l) : null,
				close: Number(c),
				volume: v ? Number(v) : null,
			} as PriceQuote;
		});
}

export class StooqPriceFeed implements IPriceFeed {
	async getDailyHistory(ticker: string, _years: number): Promise<PriceQuote[]> {
		const sym = toStooqSymbol(ticker);
		const url = `https://stooq.com/q/d/l/?s=${encodeURIComponent(sym)}&i=d`;
		const r = await fetch(url, { next: { revalidate: 3600 } });
		if (!r.ok) throw new Error(`stooq error: ${r.status}`);
		const csv = await r.text();
		return parseCsv(csv);
	}
}


