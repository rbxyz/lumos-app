export function dy12m(divs: { date: Date; valuePerShare: number }[], currentPrice: number) {
	const cutoff = new Date();
	cutoff.setMonth(cutoff.getMonth() - 12);
	const sum = divs
		.filter((d) => d.date >= cutoff)
		.reduce((acc, d) => acc + (d.valuePerShare || 0), 0);
	return currentPrice > 0 ? sum / currentPrice : 0;
}

export function xirr(cashflows: { date: Date; amount: number }[]) {
	if (cashflows.length === 0) return 0;
	const toYearFrac = (d0: Date, d: Date) =>
		(d.getTime() - d0.getTime()) / (365 * 24 * 3600 * 1000);
	const t0 = cashflows[0]?.date!;
	let r = 0.15;
	for (let i = 0; i < 100; i++) {
		let f = 0,
			fp = 0;
		for (const cf of cashflows) {
			const t = toYearFrac(t0, cf.date);
			const denom = Math.pow(1 + r, t);
			f += cf.amount / denom;
			fp += (-t * cf.amount) / (denom * (1 + r));
		}
		const nr = r - f / fp;
		if (Math.abs(nr - r) < 1e-7) return r;
		r = nr;
	}
	return r;
}

export function roi(finalValue: number, investedValue: number) {
	if (!isFinite(finalValue) || !isFinite(investedValue) || investedValue === 0) return 0;
	return (finalValue - investedValue) / investedValue;
}


