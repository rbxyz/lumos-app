import { z } from "zod";
import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { assets, dividends, quotes } from "~/server/db/schema";
import { and, eq, desc, gte } from "drizzle-orm";
import { BrapiDividendFeed, BrapiPriceFeed, BrapiSearchFeed } from "~/server/providers/brapi";
import { StooqPriceFeed } from "~/server/providers/stooq";
import { dy12m as dy12mCalc } from "~/server/lib/metrics";
import { guessAssetTypeFromTicker } from "~/server/providers/types";

const priceFeedPrimary = new BrapiPriceFeed();
const priceFeedFallback = new StooqPriceFeed();
const dividendFeed = new BrapiDividendFeed();
const searchFeed = new BrapiSearchFeed();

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
			const type = input.type ?? guessAssetTypeFromTicker(t);
			const existing = await ctx.db.query.assets.findFirst({
				where: (as, { eq }) => eq(as.ticker, t),
			});
			if (existing) return existing;
			const [inserted] = await ctx.db
				.insert(assets)
				.values({ ticker: t, type, name: input.name })
				.returning();
			return inserted;
		}),

	sync: publicProcedure
		.input(z.object({ ticker: z.string().min(3), years: z.number().min(1).max(10).default(5) }))
		.mutation(async ({ ctx, input }) => {
			const t = input.ticker.toUpperCase();
			let asset = await ctx.db.query.assets.findFirst({ where: (as, { eq }) => eq(as.ticker, t) });
			if (!asset) {
				const [created] = await ctx.db
					.insert(assets)
					.values({ ticker: t, type: guessAssetTypeFromTicker(t) })
					.returning();
				asset = created;
			}

			// Fetch prices (primary -> fallback)
			let history;
			try {
				history = await priceFeedPrimary.getDailyHistory(t, input.years);
			} catch {
				history = await priceFeedFallback.getDailyHistory(t, input.years);
			}
			if (history.length) {
				const values = history.map((q) => ({
					assetId: asset!.id,
					date: q.date,
					open: q.open ?? null,
					high: q.high ?? null,
					low: q.low ?? null,
					close: q.close,
					volume: q.volume ?? null,
					provider: "auto",
				}));
				await ctx.db
					.insert(quotes)
					.values(values)
					.onConflictDoNothing({ target: [quotes.assetId, quotes.date] });
			}

			// Fetch dividends
			try {
				const divs = await dividendFeed.getDividends(t);
				if (divs.length) {
					await ctx.db
						.insert(dividends)
						.values(
							divs.map((d) => ({
								assetId: asset!.id,
								payDate: d.date,
								valuePerShare: d.valuePerShare,
								type: "DIVIDEND",
								provider: "auto",
							})),
						)
						.onConflictDoNothing({
							target: [dividends.assetId, dividends.payDate, dividends.valuePerShare],
						});
				}
			} catch {}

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
				.where(and(eq(dividends.assetId, asset.id), gte(dividends.payDate, cutoff)));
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
						.where(and(eq(dividends.assetId, a.id), gte(dividends.payDate, cutoff)));
					const dy = dy12mCalc(
						divs.map((d) => ({ date: new Date(d.payDate), valuePerShare: Number(d.valuePerShare) })),
						latest ? Number(latest.close) : 0,
					);
					return { ...a, price: latest ? Number(latest.close) : null, dy12m: dy };
				}),
			);
			return result;
		}),
});


