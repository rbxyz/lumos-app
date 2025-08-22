"use client";

import { useState } from "react";
import { api } from "~/trpc/react";

export function AssetQuickActions() {
	const [ticker, setTicker] = useState("");
	const [years, setYears] = useState(5);
	const [showSuggest, setShowSuggest] = useState(false);

	const utils = api.useUtils();
	const register = api.assets.register.useMutation();
	const sync = api.assets.sync.useMutation({
		onSuccess: async () => {
			await utils.invalidate();
		},
	});

	const dyQuery = api.assets.dy12m.useQuery(
		{ ticker },
		{ enabled: ticker.trim().length >= 3 },
	);

	const suggest = api.assets.suggest.useQuery(
		{ q: ticker, limit: 8 },
		{ enabled: ticker.trim().length >= 2 },
	);

	return (
		<div className="w-full max-w-xl space-y-4 rounded-xl border border-white/10 bg-white/5 p-4">
			<h3 className="text-xl font-semibold">Ativo rápido (registrar/sync/DY)</h3>
			<div className="flex gap-2">
				<div className="relative flex-1">
					<input
					value={ticker}
					onChange={(e) => { setTicker(e.target.value.toUpperCase()); setShowSuggest(true); }}
					placeholder="Ex.: HGLG11"
					className="w-full rounded bg-white/10 px-3 py-2 outline-none"
				/>
					{showSuggest && suggest.data && suggest.data.length > 0 && (
						<div className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded bg-black/80 shadow-lg ring-1 ring-white/10">
							{suggest.data.map((s) => (
								<button
									key={s.ticker}
									onClick={() => { setTicker(s.ticker); setShowSuggest(false); }}
									className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-white/10"
								>
									<span>{s.ticker}</span>
									<span className="text-xs opacity-80">{s.name}</span>
								</button>
							))}
						</div>
					)}
				</div>
				<input
					type="number"
					min={1}
					max={10}
					value={years}
					onChange={(e) => setYears(Number(e.target.value))}
					className="w-24 rounded bg-white/10 px-3 py-2 outline-none"
				/>
			</div>
			<div className="flex flex-wrap gap-2">
				<button
					onClick={() => register.mutate({ ticker })}
					disabled={register.isPending || ticker.length < 3}
					className="rounded bg-white/10 px-4 py-2 hover:bg-white/20 disabled:opacity-50"
				>
					{register.isPending ? "Registrando..." : "Registrar"}
				</button>
				<button
					onClick={() => sync.mutate({ ticker, years })}
					disabled={sync.isPending || ticker.length < 3}
					className="rounded bg-white/10 px-4 py-2 hover:bg-white/20 disabled:opacity-50"
				>
					{sync.isPending ? "Sincronizando..." : "Sync histórico"}
				</button>
				<div className="ml-auto text-right">
					<div className="text-sm opacity-80">DY 12m</div>
					<div className="text-2xl font-bold">
						{dyQuery.isLoading ? "--" : (dyQuery.data?.dy12m ?? 0).toFixed(3)}
					</div>
				</div>
			</div>
		</div>
	);
}


