"use client";

import { api } from "~/trpc/react";

export function AssetList() {
	const q = api.assets.list.useQuery({ limit: 50 });

	return (
		<div className="rounded-xl border border-white/10 bg-white/5">
			<div className="px-4 py-3 text-lg font-semibold">Ativos</div>
			<div className="overflow-x-auto">
				<table className="min-w-full text-sm">
					<thead className="bg-white/10">
						<tr>
							<th className="px-3 py-2 text-left">Ticker</th>
							<th className="px-3 py-2 text-left">Nome</th>
							<th className="px-3 py-2 text-right">Preço</th>
							<th className="px-3 py-2 text-right">DY 12m</th>
						</tr>
					</thead>
					<tbody>
						{q.isLoading ? (
							<tr><td className="px-3 py-4" colSpan={4}>Carregando...</td></tr>
						) : (
							(q.data ?? []).map((a) => (
								<tr key={a.id} className="odd:bg-white/0 even:bg-white/5">
									<td className="px-3 py-2">{a.ticker}</td>
									<td className="px-3 py-2">{a.name ?? "—"}</td>
									<td className="px-3 py-2 text-right">{a.price != null ? Number(a.price).toFixed(2) : "—"}</td>
									<td className="px-3 py-2 text-right">{(a.dy12m * 100).toFixed(2)}%</td>
								</tr>
							))
						)}
					</tbody>
				</table>
			</div>
		</div>
	);
}


