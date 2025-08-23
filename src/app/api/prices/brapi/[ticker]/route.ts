import { NextRequest, NextResponse } from "next/server";
import { BrapiPriceFeed } from "~/server/providers/brapi";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ ticker: string }> }) {
    const params = await ctx.params;
    const ticker = params.ticker.toUpperCase();
    const feed = new BrapiPriceFeed();
    try {
        const price = await feed.getCurrentPrice(ticker);
        return NextResponse.json({ ok: true, provider: "brapi", ticker, price });
    } catch (err) {
        return NextResponse.json({ ok: false, provider: "brapi", ticker, error: String(err) }, { status: 500 });
    }
}
