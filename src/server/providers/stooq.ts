import type { IPriceFeed, PriceQuote, CurrentPrice } from "./types";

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
			const toNum = (x: string | undefined) => (x && x !== "N/D" ? Number(x) : null);
			const close = toNum(c);
			return {
				date: new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()),
				open: toNum(o),
				high: toNum(h),
				low: toNum(l),
				close: close ?? 0,
				volume: toNum(v),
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

	async getCurrentPrice(ticker: string): Promise<CurrentPrice | null> {
		const sym = toStooqSymbol(ticker);
		const url = `https://stooq.com/q/l/?s=${encodeURIComponent(sym)}&f=sd2ohgcv&h&e=csv`;
		const r = await fetch(url, { next: { revalidate: 60 } }); // 1 min cache for real-time data
		if (!r.ok) return null;
		const csv = await r.text();
		const lines = csv.trim().split('\n');
		if (lines.length < 2) return null;

		const data = lines[1]?.split(',');
		if (!data || data.length < 8) return null;
		const [, , open, , , close, volume] = data;
		const toNum = (x: string | undefined) => (x && x !== "N/D" ? Number(x) : null);
		const price = toNum(close);
		const openPrice = toNum(open);
		if (price == null || openPrice == null) return null;
		const change = price - openPrice;
		const changePercent = openPrice > 0 ? (change / openPrice) * 100 : 0;

		return {
			ticker: ticker.toUpperCase(),
			price,
			change,
			changePercent,
			volume: toNum(volume) ?? undefined,
			previousClose: openPrice,
		};
	}
}


