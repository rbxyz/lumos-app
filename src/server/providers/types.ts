export type AssetType = "FII" | "RF_PUBLIC" | "RF_PRIVATE" | "STOCK" | "ETF" | "BDR";

export interface PriceQuote {
	date: Date;
	open?: number | null;
	high?: number | null;
	low?: number | null;
	close: number;
	volume?: number | null;
}

export interface CurrentPrice {
	ticker: string;
	price: number;
	change: number;
	changePercent: number;
	volume?: number;
	marketCap?: number;
	previousClose?: number;
}

export interface DividendEvent {
	date: Date;
	valuePerShare: number;
	type?: "DIVIDEND" | "JCP" | "INTEREST" | "COUPON" | "AMORTIZATION";
}

export interface IPriceFeed {
	getDailyHistory(ticker: string, years: number): Promise<PriceQuote[]>;
	getCurrentPrice(ticker: string): Promise<CurrentPrice | null>;
}

export interface IDividendFeed {
	getDividends(ticker: string): Promise<DividendEvent[]>;
}

export function guessAssetTypeFromTicker(ticker: string): AssetType {
	const t = ticker.toUpperCase();
	if (/[0-9]{2}$/.test(t) && t.endsWith("11")) return "FII";
	return "STOCK";
}

export interface AssetSuggestion {
	ticker: string;
	name?: string;
	type?: AssetType;
}

export interface ISearchFeed {
	searchTickers(query: string, limit?: number): Promise<AssetSuggestion[]>;
}


