import { NextRequest, NextResponse } from 'next/server';

export async function GET(
	request: NextRequest,
	ctx: { params: Promise<{ ticker: string }> }
) {
	const params = await ctx.params;
	const ticker = params.ticker.toUpperCase();

	// Dados mockados para teste
	const mockData = {
		ticker,
		price: Math.random() * 100 + 10, // Preço aleatório entre 10 e 110
		change: (Math.random() - 0.5) * 2, // Variação entre -1 e 1
		changePercent: (Math.random() - 0.5) * 10, // Variação percentual entre -5% e 5%
		volume: Math.floor(Math.random() * 1000000) + 100000,
		marketCap: Math.floor(Math.random() * 1000000000) + 100000000,
		previousClose: Math.random() * 100 + 10,
		timestamp: new Date().toISOString(),
		isTestData: true,
	};

	return NextResponse.json(mockData, {
		headers: {
			'Content-Type': 'application/json',
			'Cache-Control': 'no-cache',
		},
	});
}
