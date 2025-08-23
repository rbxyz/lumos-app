import { z } from "zod";
import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { transactions, assets, quotes, dividends } from "~/server/db/schema";
import { and, desc, eq, gte } from "drizzle-orm";
import { roi as roiCalc } from "~/server/lib/metrics";

export const positionsRouter = createTRPCRouter({
	createTransaction: publicProcedure
		.input(
			z.object({
				walletId: z.string().uuid(),
				assetTicker: z.string().min(3),
				type: z.enum(["BUY", "SELL", "INCOME", "FEE", "TAX"]),
				incomeType: z.enum(["DIVIDEND", "JCP", "INTEREST", "COUPON", "AMORTIZATION"]).optional(),
				quantity: z.number().nonnegative().default(0),
				price: z.number().nonnegative().default(0),
				fees: z.number().nonnegative().default(0),
				taxes: z.number().nonnegative().default(0),
				tradeDate: z.date(),
				notes: z.string().optional(),
			}),
		)
		.mutation(async ({ ctx, input }) => {
			const t = input.assetTicker.toUpperCase();
			let asset = await ctx.db.query.assets.findFirst({ where: (a, { eq }) => eq(a.ticker, t) });
			if (!asset) {
				const [created] = await ctx.db
					.insert(assets)
					.values({ ticker: t, type: "STOCK" })
					.returning();
				asset = created;
			}

			// Garantir que asset não é undefined
			if (!asset) {
				throw new Error(`Falha ao criar ou encontrar asset para ticker: ${t}`);
			}

			const [tx] = await ctx.db
				.insert(transactions)
				.values({
					walletId: input.walletId,
					assetId: asset.id,
					type: input.type,
					incomeType: input.incomeType,
					quantity: String(input.quantity),
					price: String(input.price),
					fees: String(input.fees),
					taxes: String(input.taxes),
					tradeDate: input.tradeDate,
					notes: input.notes,
				})
				.returning();
			return tx;
		}),

	listByWallet: publicProcedure
		.input(z.object({ walletId: z.string().uuid() }))
		.query(async ({ ctx, input }) => {
			return ctx.db.query.transactions.findMany({ where: (t, { eq }) => eq(t.walletId, input.walletId) });
		}),

	roi: publicProcedure
		.input(z.object({ positionTicker: z.string().min(3), walletId: z.string().uuid(), months: z.number().min(1).max(120).default(6) }))
		.query(async ({ ctx, input }) => {
			const t = input.positionTicker.toUpperCase();
			const asset = await ctx.db.query.assets.findFirst({ where: (a, { eq }) => eq(a.ticker, t) });
			if (!asset) return { ticker: t, roi: 0 };
			const cutoff = new Date();
			cutoff.setMonth(cutoff.getMonth() - input.months);
			const txs = await ctx.db
				.select()
				.from(transactions)
				.where(and(eq(transactions.walletId, input.walletId), eq(transactions.assetId, asset.id), gte(transactions.tradeDate, cutoff)));

			// Invested value and cash inflows/outflows
			let invested = 0;
			let quantity = 0;
			for (const tx of txs) {
				const qty = Number(tx.quantity);
				const price = Number(tx.price);
				if (tx.type === "BUY") {
					invested += qty * price + Number(tx.fees) + Number(tx.taxes);
					quantity += qty;
				} else if (tx.type === "SELL") {
					invested -= qty * price - Number(tx.fees) - Number(tx.taxes);
					quantity -= qty;
				}
			}

			// Dividends in period
			const cutoffString = cutoff.toISOString().split('T')[0]!; // Convert Date to YYYY-MM-DD string
			const divs = await ctx.db
				.select()
				.from(dividends)
				.where(and(eq(dividends.assetId, asset.id), gte(dividends.payDate, cutoffString)));
			const income = divs.reduce((a, d) => a + Number(d.valuePerShare) * quantity, 0);

			// Mark-to-market
			const latest = await ctx.db.query.quotes.findFirst({ where: (q, { eq }) => eq(q.assetId, asset.id), orderBy: (q, { desc }) => [desc(q.date)] });
			const mtm = (latest ? Number(latest.close) : 0) * quantity;

			const finalValue = mtm + income;
			const r = roiCalc(finalValue, Math.max(1e-9, invested));
			return { ticker: t, months: input.months, roi: r };
		}),
});


