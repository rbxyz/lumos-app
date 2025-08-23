import { env } from "~/env";
import type { IPriceFeed, PriceQuote, IDividendFeed, DividendEvent, ISearchFeed, AssetSuggestion, CurrentPrice } from "./types";

function buildBrapiUrl(path: string, params: Record<string, string | number | undefined>) {
	const url = new URL(`https://brapi.dev/api/${path}`);
	for (const [k, v] of Object.entries(params)) {
		if (v !== undefined) url.searchParams.set(k, String(v));
	}
	// Mantém suporte via query param (opcional). Header é preferível e aplicado no fetch.
	if (env.BRAPI_TOKEN) url.searchParams.set("token", env.BRAPI_TOKEN);
	return url.toString();
}

function mapBrapiHistory(json: unknown): PriceQuote[] {
	const j = json as any;
	const result = j?.results?.[0];
	const prices: any[] = result?.historicalDataPrice || result?.prices || [];
	return prices
		.filter((p) => p?.date && (p?.close ?? p?.adjClose ?? p?.c))
		.map((p) => {
			const d = typeof p.date === "number" ? new Date(p.date * 1000) : new Date(p.date);
			return {
				date: new Date(d.getFullYear(), d.getMonth(), d.getDate()),
				open: Number(p.open ?? p.o ?? null) ?? null,
				high: Number(p.high ?? p.h ?? null) ?? null,
				low: Number(p.low ?? p.l ?? null) ?? null,
				close: Number(p.close ?? p.adjClose ?? p.c),
				volume: p.volume != null ? Number(p.volume) : null,
			} satisfies PriceQuote;
		});
}

export class BrapiPriceFeed implements IPriceFeed {
	async getDailyHistory(ticker: string, years: number): Promise<PriceQuote[]> {
		const range = `${Math.max(1, Math.min(10, years))}y`;
		const url = buildBrapiUrl(`quote/${encodeURIComponent(ticker)}`, {
			range,
			interval: "1d",
		});
		const r = await fetch(url, { next: { revalidate: 3600 }, headers: env.BRAPI_TOKEN ? { Authorization: `Bearer ${env.BRAPI_TOKEN}` } : undefined });
		if (!r.ok) throw new Error(`brapi error: ${r.status}`);
		const json = await r.json();
		return mapBrapiHistory(json);
	}

	async getCurrentPrice(ticker: string): Promise<CurrentPrice | null> {
		const url = buildBrapiUrl(`quote/${encodeURIComponent(ticker)}`, {});
		const r = await fetch(url, { next: { revalidate: 30 }, headers: env.BRAPI_TOKEN ? { Authorization: `Bearer ${env.BRAPI_TOKEN}` } : undefined });
		if (!r.ok) return null;
		const json: any = await r.json();
		const result = json?.results?.[0];
		if (!result) return null;

		const price = Number(result.regularMarketPrice ?? result.price ?? result.close ?? result.c ?? 0);
		const previousClose = Number(result.regularMarketPreviousClose ?? result.previousClose ?? result.regularMarketOpen ?? price);
		if (!isFinite(price) || price <= 0) return null;
		const change = price - (isFinite(previousClose) ? previousClose : price);
		const changePercent = previousClose > 0 ? (change / previousClose) * 100 : 0;

		return {
			ticker: String(result.symbol ?? ticker).toUpperCase(),
			price,
			change,
			changePercent,
			volume: result.regularMarketVolume ? Number(result.regularMarketVolume) : undefined,
			marketCap: result.marketCap ? Number(result.marketCap) : undefined,
			previousClose: isFinite(previousClose) ? previousClose : undefined,
		};
	}
}

export class BrapiDividendFeed implements IDividendFeed {
	async getDividends(ticker: string): Promise<DividendEvent[]> {
		const url = buildBrapiUrl(`quote/${encodeURIComponent(ticker)}`, {
			fundamental: "true",
			dividends: "true",
		});
		const r = await fetch(url, { next: { revalidate: 3600 }, headers: env.BRAPI_TOKEN ? { Authorization: `Bearer ${env.BRAPI_TOKEN}` } : undefined });
		if (!r.ok) return [];
		const j: any = await r.json();
		const res = j?.results?.[0] ?? {};
		const dividends: any[] = res?.dividends ?? res?.cashDividends ?? res?.calendarEvents?.dividends ?? [];
		return dividends
			.filter((d) => d?.date || d?.paymentDate)
			.map((d) => {
				const raw = d?.date ?? d?.paymentDate;
				const val = d?.dividend ?? d?.amount ?? d?.value ?? d?.cash ?? 0;
				const dt = typeof raw === "number" ? new Date(raw * 1000) : new Date(raw);
				return {
					date: new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()),
					valuePerShare: Number(val) || 0,
					type: "DIVIDEND",
				} as DividendEvent;
			})
			.filter((d) => d.valuePerShare > 0);
	}
}

export class BrapiSearchFeed implements ISearchFeed {
	async searchTickers(query: string, limit = 10): Promise<AssetSuggestion[]> {
		const url = buildBrapiUrl(`quote/list`, { search: query, limit });
		const r = await fetch(url, { next: { revalidate: 300 }, headers: env.BRAPI_TOKEN ? { Authorization: `Bearer ${env.BRAPI_TOKEN}` } : undefined });
		if (!r.ok) return [];
		const j: any = await r.json();
		const items: any[] = j?.stocks || j?.results || [];
		return items
			.map((it) => ({
				ticker: String(it?.stock ?? it?.symbol ?? it?.code ?? "").toUpperCase(),
				name: it?.name ?? it?.longName ?? undefined,
			}) as AssetSuggestion)
			.filter((s) => s.ticker);
	}
}


