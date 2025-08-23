import { z } from "zod";
import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { assets, dividends, quotes } from "~/server/db/schema";
import { and, eq, desc, gte } from "drizzle-orm";
import { BrapiDividendFeed, BrapiPriceFeed, BrapiSearchFeed } from "~/server/providers/brapi";
import { StooqPriceFeed } from "~/server/providers/stooq";
import { YahooPriceFeed } from "~/server/providers/yahoo";
import { dy12m as dy12mCalc } from "~/server/lib/metrics";
import { guessAssetTypeFromTicker } from "~/server/providers/types";
import { env } from "~/env";

const priceFeedPrimary = new BrapiPriceFeed();
const priceFeedFallback = new StooqPriceFeed();
const priceFeedYahoo = new YahooPriceFeed();
const dividendFeed = new BrapiDividendFeed();
const searchFeed = new BrapiSearchFeed();

// --- Simple in-memory daily rate limiter (reset at UTC midnight) ---
const DAILY_LIMIT = env.BRAPI_DAILY_LIMIT ?? 400;
let dailyCount = 0;
let dayKey = new Date().toISOString().slice(0, 10); // YYYY-MM-DD UTC
function canConsumeDaily(n = 1): boolean {
	const todayKey = new Date().toISOString().slice(0, 10);
	if (todayKey !== dayKey) {
		dayKey = todayKey;
		dailyCount = 0;
	}
	return dailyCount + n <= DAILY_LIMIT;
}
function consumeDaily(n = 1) {
	const todayKey = new Date().toISOString().slice(0, 10);
	if (todayKey !== dayKey) {
		dayKey = todayKey;
		dailyCount = 0;
	}
	dailyCount += n;
}

// Helper function to convert Date to YYYY-MM-DD string
function dateToISOString(date: Date): string {
	const iso = date.toISOString();
	return iso.split('T')[0] || iso;
}

export const assetsRouter = createTRPCRouter({
	register: publicProcedure
		.input(
			z.object({
				ticker: z.string().min(3),
				type: z
					.enum(["FII", "RF_PUBLIC", "RF_PRIVATE", "STOCK", "ETF", "BDR"])
					.optional(),
				name: z.string().optional(),
			})
		)
		.mutation(async ({ ctx, input }) => {
			const t = input.ticker.toUpperCase();
			console.log("assets.register: input", input);
			const type = input.type ?? guessAssetTypeFromTicker(t);
			const existing = await ctx.db.query.assets.findFirst({
				where: (as, { eq }) => eq(as.ticker, t),
			});
			if (existing) {
				console.log("assets.register: already exists", existing);
				return existing;
			}
			const [inserted] = await ctx.db
				.insert(assets)
				.values({ ticker: t, type, name: input.name })
				.returning();
			console.log("assets.register: created", inserted);
			return inserted;
		}),

	setManualPrice: publicProcedure
		.input(
			z.object({
				ticker: z.string().min(3),
				price: z.number().positive(),
				date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), // YYYY-MM-DD
			})
		)
		.mutation(async ({ ctx, input }) => {
			console.log("assets.setManualPrice: input", input);
			const t = input.ticker.toUpperCase();
			let asset = await ctx.db.query.assets.findFirst({ where: (as, { eq }) => eq(as.ticker, t) });
			if (!asset) {
				console.log("assets.setManualPrice: asset not found, creating", t);
				const [created] = await ctx.db
					.insert(assets)
					.values({ ticker: t, type: guessAssetTypeFromTicker(t) })
					.returning();
				asset = created;
			}
			const assetId = asset!.id; // assegura não indefinido
			const today = input.date ?? dateToISOString(new Date());
			await ctx.db
				.insert(quotes)
				.values({ assetId, date: today, close: String(input.price), provider: "manual" })
				.onConflictDoUpdate({
					target: [quotes.assetId, quotes.date],
					set: { close: String(input.price), provider: "manual" },
				});
			console.log("assets.setManualPrice: upsert ok", { assetId, date: today, price: input.price });
			return { ok: true };
		}),

	currentPrice: publicProcedure
		.input(z.object({ ticker: z.string().min(3) }))
		.query(async ({ ctx, input }) => {
			const t = input.ticker.toUpperCase();
			console.log("assets.currentPrice: input", input);

			// Rate limiter: prioriza brapi até atingir o limite diário
			if (canConsumeDaily()) {
				try {
					const price = await priceFeedPrimary.getCurrentPrice(t);
					console.log("assets.currentPrice: brapi result", price);
					consumeDaily();
					if (price) return price;
				} catch (err) {
					console.error("assets.currentPrice: brapi error", err);
					consumeDaily();
				}
			} else {
				console.log("assets.currentPrice: daily limit reached (brapi)");
			}

			// Fallbacks gratuitos sem consumir cota da brapi
			try {
				console.log("assets.currentPrice: falling back to stooq");
				const stooq = await priceFeedFallback.getCurrentPrice(t);
				console.log("assets.currentPrice: stooq result", stooq);
				if (stooq) return stooq;
			} catch (e1) {
				console.error("assets.currentPrice: stooq error", e1);
			}
			try {
				console.log("assets.currentPrice: falling back to yahoo");
				const y = await priceFeedYahoo.getCurrentPrice(t);
				console.log("assets.currentPrice: yahoo result", y);
				if (y) return y;
			} catch (e2) {
				console.error("assets.currentPrice: yahoo error", e2);
			}

			// Fallback final: DB
			try {
				console.log("assets.currentPrice: DB fallback lookup");
				const asset = await ctx.db.query.assets.findFirst({ where: (as, { eq }) => eq(as.ticker, t) });
				if (!asset) {
					console.log("assets.currentPrice: DB fallback asset not found");
					return null;
				}
				const lastTwo = await ctx.db
					.select({ date: quotes.date, close: quotes.close })
					.from(quotes)
					.where(eq(quotes.assetId, asset.id))
					.orderBy(desc(quotes.date))
					.limit(2);
				const latest = lastTwo[0];
				if (!latest) {
					console.log("assets.currentPrice: DB fallback no quotes");
					return null;
				}
				const prev = lastTwo[1];
				const latestClose = Number(latest.close);
				const prevClose = prev ? Number(prev.close) : latestClose;
				const change = latestClose - prevClose;
				const changePercent = prevClose > 0 ? (change / prevClose) * 100 : 0;
				const payload = { ticker: t, price: latestClose, change, changePercent, previousClose: prevClose } as const;
				console.log("assets.currentPrice: DB fallback result", payload);
				return payload as any;
			} catch (err3) {
				console.error("assets.currentPrice: DB fallback error", err3);
				return null;
			}
		}),

	testPrice: publicProcedure
		.input(z.object({ ticker: z.string().min(3) }))
		.query(async ({ input }) => {
			console.log("assets.testPrice: input", input);
			const t = input.ticker.toUpperCase();
			const payload = {
				ticker: t,
				price: Math.random() * 100 + 10,
				change: (Math.random() - 0.5) * 2,
				changePercent: (Math.random() - 0.5) * 10,
				volume: Math.floor(Math.random() * 1000000) + 100000,
				marketCap: Math.floor(Math.random() * 1000000000) + 100000000,
				previousClose: Math.random() * 100 + 10,
				isTestData: true,
			};
			console.log("assets.testPrice: result", payload);
			return payload;
		}),

	sync: publicProcedure
		.input(z.object({ ticker: z.string().min(3), years: z.number().min(1).max(10).default(5) }))
		.mutation(async ({ ctx, input }) => {
			console.log("assets.sync: input", input);
			const t = input.ticker.toUpperCase();
			let asset = await ctx.db.query.assets.findFirst({ where: (as, { eq }) => eq(as.ticker, t) });
			if (!asset) {
				console.log("assets.sync: asset not found, creating", t);
				const [created] = await ctx.db
					.insert(assets)
					.values({ ticker: t, type: guessAssetTypeFromTicker(t) })
					.returning();
				asset = created;
			}
			// Fetch prices (primary -> fallback)
			let history;
			try {
				console.log("assets.sync: fetching history from brapi");
				history = await priceFeedPrimary.getDailyHistory(t, input.years);
				console.log("assets.sync: brapi history length", history.length);
			} catch (err) {
				console.error("assets.sync: brapi history error", err);
				console.log("assets.sync: fetching history from stooq");
				history = await priceFeedFallback.getDailyHistory(t, input.years);
				console.log("assets.sync: stooq history length", history.length);
			}
			if (history.length) {
				const values = history.map((q) => ({
					assetId: asset!.id,
					date: dateToISOString(q.date),
					open: q.open ? String(q.open) : null,
					high: q.high ? String(q.high) : null,
					low: q.low ? String(q.low) : null,
					close: String(q.close),
					volume: q.volume,
					provider: "auto",
				}));
				await ctx.db
					.insert(quotes)
					.values(values)
					.onConflictDoNothing({ target: [quotes.assetId, quotes.date] });
				console.log("assets.sync: inserted quotes", values.length);
			}
			// Fetch dividends
			try {
				console.log("assets.sync: fetching dividends");
				const divs = await dividendFeed.getDividends(t);
				console.log("assets.sync: dividends fetched", divs.length);
				if (divs.length) {
					await ctx.db
						.insert(dividends)
						.values(
							divs.map((d) => ({
								assetId: asset!.id,
								payDate: dateToISOString(d.date),
								valuePerShare: String(d.valuePerShare),
								type: d.type || "DIVIDEND",
								provider: "auto",
							})),
						)
						.onConflictDoNothing({
							target: [dividends.assetId, dividends.payDate, dividends.valuePerShare],
						});
					console.log("assets.sync: inserted dividends");
				}
			} catch (err) {
				console.error("assets.sync: dividends error", err);
			}
			return { ok: true, quotes: history.length };
		}),

	dy12m: publicProcedure
		.input(z.object({ ticker: z.string().min(3) }))
		.query(async ({ ctx, input }) => {
			const t = input.ticker.toUpperCase();
			const asset = await ctx.db.query.assets.findFirst({ where: (as, { eq }) => eq(as.ticker, t) });
			if (!asset) return { ticker: t, dy12m: 0 };
			const latest = await ctx.db.query.quotes.findFirst({
				where: (q, { eq }) => eq(q.assetId, asset.id),
				orderBy: (q, { desc }) => [desc(q.date)],
			});
			const cutoff = new Date();
			cutoff.setMonth(cutoff.getMonth() - 12);
			const divs = await ctx.db
				.select({ payDate: dividends.payDate, valuePerShare: dividends.valuePerShare })
				.from(dividends)
				.where(and(eq(dividends.assetId, asset.id), gte(dividends.payDate, dateToISOString(cutoff))));
			const dy = dy12mCalc(
				divs.map((d) => ({ date: new Date(d.payDate), valuePerShare: Number(d.valuePerShare) })),
				latest ? Number(latest.close) : 0,
			);
			return { ticker: t, dy12m: dy };
		}),

	suggest: publicProcedure
		.input(z.object({ q: z.string().min(1), limit: z.number().min(1).max(20).default(8) }))
		.query(async ({ input }) => {
			return searchFeed.searchTickers(input.q, input.limit);
		}),

	list: publicProcedure
		.input(z.object({ limit: z.number().min(1).max(100).default(50) }).optional())
		.query(async ({ ctx, input }) => {
			const rows = await ctx.db.query.assets.findMany({
				limit: input?.limit ?? 50,
			});
			// enrich with latest price and dy12m
			const result = await Promise.all(
				rows.map(async (a) => {
					const latest = await ctx.db.query.quotes.findFirst({
						where: (q, { eq }) => eq(q.assetId, a.id),
						orderBy: (q, { desc }) => [desc(q.date)],
					});
					const cutoff = new Date();
					cutoff.setMonth(cutoff.getMonth() - 12);
					const divs = await ctx.db
						.select({ payDate: dividends.payDate, valuePerShare: dividends.valuePerShare })
						.from(dividends)
						.where(and(eq(dividends.assetId, a.id), gte(dividends.payDate, dateToISOString(cutoff))));
					const dy = dy12mCalc(
						divs.map((d) => ({ date: new Date(d.payDate), valuePerShare: Number(d.valuePerShare) })),
						latest ? Number(latest.close) : 0,
					);
					return { ...a, price: latest ? Number(latest.close) : null, dy12m: dy };
				}),
			);
			return result;
		}),

	saveFundQuick: publicProcedure
		.input(z.object({ ticker: z.string().min(3), quantity: z.number().positive(), price: z.number().positive().optional(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }))
		.mutation(async ({ ctx, input }) => {
			const t = input.ticker.toUpperCase();
			console.log("assets.saveFundQuick: input", input);
			let asset = await ctx.db.query.assets.findFirst({ where: (as, { eq }) => eq(as.ticker, t) });
			if (!asset) {
				const [created] = await ctx.db
					.insert(assets)
					.values({ ticker: t, type: guessAssetTypeFromTicker(t) })
					.returning();
				asset = created;
			}
			const assetId = asset!.id;
			const assetTicker = asset!.ticker;
			const assetType = asset!.type;
			const assetName = asset!.name ?? null;
			const assetMetadata = (asset!.metadata as any) ?? {};
			// Determine price
			let price = input.price;
			if (price == null) {
				// try API
				try {
					const p = await priceFeedPrimary.getCurrentPrice(t);
					if (p?.price) price = p.price;
				} catch { }
				if (price == null) {
					const s = await priceFeedFallback.getCurrentPrice(t);
					if (s?.price) price = s.price;
				}
				if (price == null) {
					const y = await priceFeedYahoo.getCurrentPrice(t);
					if (y?.price) price = y.price;
				}
			}
			if (price == null || !isFinite(price) || price <= 0) throw new Error("Preço indisponível para salvar fundo");
			const today = input.date ?? dateToISOString(new Date());
			await ctx.db
				.insert(quotes)
				.values({ assetId: assetId, date: today, close: String(price), provider: "quick" })
				.onConflictDoUpdate({ target: [quotes.assetId, quotes.date], set: { close: String(price), provider: "quick" } });
			// Update metadata.quick
			const meta = assetMetadata;
			const quick = meta.quick ?? { invested: 0, quantity: 0 };
			const newInvested = Number(quick.invested || 0) + input.quantity * price;
			const newQuantity = Number(quick.quantity || 0) + input.quantity;
			const avgPrice = newQuantity > 0 ? newInvested / newQuantity : 0;
			const newMeta = { ...meta, quick: { invested: newInvested, quantity: newQuantity, avgPrice } };
			await ctx.db
				.insert(assets)
				.values({ id: assetId, ticker: assetTicker, type: assetType, name: assetName, metadata: newMeta })
				.onConflictDoUpdate({ target: [assets.id], set: { metadata: newMeta } });
			console.log("assets.saveFundQuick: updated", { assetId, quick: newMeta.quick });
			return { ok: true, quick: newMeta.quick };
		}),

	quickSummary: publicProcedure
		.query(async ({ ctx }) => {
			const rows = await ctx.db.query.assets.findMany();
			let investedTotal = 0;
			let quantityTotal = 0;
			let mtmTotal = 0;
			const items: Array<{ ticker: string; invested: number; quantity: number; avgPrice: number; lastPrice: number; mtm: number }> = [];
			for (const a of rows) {
				const meta: any = (a.metadata as any) ?? {};
				const quick = meta.quick ?? { invested: 0, quantity: 0, avgPrice: 0 };
				if (!quick.quantity && !quick.invested) continue;
				const latest = await ctx.db.query.quotes.findFirst({ where: (q, { eq }) => eq(q.assetId, a.id), orderBy: (q, { desc }) => [desc(q.date)] });
				const lastPrice = latest ? Number(latest.close) : quick.avgPrice ?? 0;
				const mtm = lastPrice * (Number(quick.quantity) || 0);
				investedTotal += Number(quick.invested) || 0;
				quantityTotal += Number(quick.quantity) || 0;
				mtmTotal += mtm;
				items.push({ ticker: a.ticker, invested: Number(quick.invested) || 0, quantity: Number(quick.quantity) || 0, avgPrice: Number(quick.avgPrice) || 0, lastPrice, mtm });
			}
			return { investedTotal, quantityTotal, mtmTotal, items };
		}),

	savedPrices: publicProcedure
		.query(async ({ ctx }) => {
			console.log("assets.savedPrices: fetching all saved prices");
			const assets = await ctx.db.query.assets.findMany({
				with: {
					quotes: {
						orderBy: [desc(quotes.date)],
						limit: 1
					}
				}
			});

			const result = assets
				.filter((asset: any) => asset.quotes && asset.quotes.length > 0)
				.map((asset: any) => {
					const latestQuote = asset.quotes[0];
					if (!latestQuote) return null;

					const price = Number(latestQuote.close);
					const previousQuotes = asset.quotes.slice(1);
					const previousPrice = previousQuotes.length > 0 ? Number(previousQuotes[0].close) : price;
					const change = price - previousPrice;
					const changePercent = previousPrice > 0 ? (change / previousPrice) * 100 : 0;

					return {
						ticker: asset.ticker,
						price: price,
						change: change,
						changePercent: changePercent,
						provider: latestQuote.provider,
						lastUpdated: latestQuote.date,
						type: asset.type
					};
				})
				.filter(Boolean);

			console.log("assets.savedPrices: found", result.length, "assets with prices");
			return result;
		}),
});


