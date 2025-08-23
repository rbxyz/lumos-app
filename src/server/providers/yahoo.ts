import type { IPriceFeed, PriceQuote, CurrentPrice } from "./types";

function parseYahooQuote(json: any): CurrentPrice | null {
    const r = json?.quoteResponse?.result?.[0];
    if (!r) return null;
    const price = Number(r.regularMarketPrice ?? r.bid ?? r.ask ?? r.postMarketPrice ?? 0);
    if (!isFinite(price) || price <= 0) return null;
    const prev = Number(r.regularMarketPreviousClose ?? r.previousClose ?? r.regularMarketOpen ?? price);
    const change = price - prev;
    const changePercent = prev > 0 ? (change / prev) * 100 : 0;
    return {
        ticker: String(r.symbol ?? r.shortName ?? "").toUpperCase(),
        price,
        change,
        changePercent,
        volume: r.regularMarketVolume ? Number(r.regularMarketVolume) : undefined,
        previousClose: prev,
    };
}

export class YahooPriceFeed implements IPriceFeed {
    async getDailyHistory(_ticker: string, _years: number): Promise<PriceQuote[]> {
        // Não utilizado neste escopo
        return [];
    }

    async getCurrentPrice(ticker: string): Promise<CurrentPrice | null> {
        // Endpoint público (não-oficial). Pode estar sujeito a rate limit/alterações.
        const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(ticker)}`;
        const r = await fetch(url, { next: { revalidate: 60 } });
        if (!r.ok) return null;
        const json = await r.json();
        return parseYahooQuote(json);
    }
}
