import { NextRequest, NextResponse } from "next/server";
import { BrapiPriceFeed } from "~/server/providers/brapi";
import { StooqPriceFeed } from "~/server/providers/stooq";
import { db } from "~/server/db";
import { assets, quotes } from "~/server/db/schema";
import { desc, eq } from "drizzle-orm";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ ticker: string }> }) {
    const params = await ctx.params;
    const ticker = params.ticker.toUpperCase();
    const brapi = new BrapiPriceFeed();
    const stooq = new StooqPriceFeed();
    try {
        const p1 = await brapi.getCurrentPrice(ticker);
        if (p1) return NextResponse.json({ ok: true, provider: "brapi", ticker, price: p1 });
        const p2 = await stooq.getCurrentPrice(ticker);
        if (p2) return NextResponse.json({ ok: true, provider: "stooq", ticker, price: p2 });
    } catch { }

    // Fallback DB
    try {
        const asset = await db.query.assets.findFirst({ where: (as, { eq }) => eq(as.ticker, ticker) });
        if (!asset) return NextResponse.json({ ok: false, provider: "db", ticker, error: "asset not found" }, { status: 404 });
        const lastTwo = await db
            .select({ date: quotes.date, close: quotes.close })
            .from(quotes)
            .where(eq(quotes.assetId, asset.id))
            .orderBy(desc(quotes.date))
            .limit(2);
        const latest = lastTwo[0];
        if (!latest) return NextResponse.json({ ok: false, provider: "db", ticker, error: "no quotes" }, { status: 404 });
        const prev = lastTwo[1];
        const latestClose = Number(latest.close);
        const prevClose = prev ? Number(prev.close) : latestClose;
        const change = latestClose - prevClose;
        const changePercent = prevClose > 0 ? (change / prevClose) * 100 : 0;
        return NextResponse.json({ ok: true, provider: "db", ticker, price: { ticker, price: latestClose, change, changePercent, previousClose: prevClose } });
    } catch (err) {
        return NextResponse.json({ ok: false, provider: "db", ticker, error: String(err) }, { status: 500 });
    }
}
