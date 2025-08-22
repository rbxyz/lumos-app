import { z } from "zod";
import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { wallets } from "~/server/db/schema";

export const walletsRouter = createTRPCRouter({
	create: publicProcedure
		.input(z.object({ userId: z.string().uuid(), name: z.string().min(1) }))
		.mutation(async ({ ctx, input }) => {
			const [w] = await ctx.db.insert(wallets).values(input).returning();
			console.log("wallet created", w);
			return w;
		}),

	listByUser: publicProcedure
		.input(z.object({ userId: z.string().uuid() }))
		.query(async ({ ctx, input }) => {
			return ctx.db.query.wallets.findMany({ where: (w, { eq }) => eq(w.userId, input.userId) });
		}),
});


