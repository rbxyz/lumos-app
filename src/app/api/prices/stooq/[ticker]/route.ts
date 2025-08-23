import { NextRequest, NextResponse } from "next/server";
import { StooqPriceFeed } from "~/server/providers/stooq";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ ticker: string }> }) {
    const params = await ctx.params;
    const ticker = params.ticker.toUpperCase();
    const feed = new StooqPriceFeed();
    try {
        const price = await feed.getCurrentPrice(ticker);
        return NextResponse.json({ ok: true, provider: "stooq", ticker, price });
    } catch (err) {
        return NextResponse.json({ ok: false, provider: "stooq", ticker, error: String(err) }, { status: 500 });
    }
}
