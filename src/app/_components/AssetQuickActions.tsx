"use client";

import { useState } from "react";
import { api } from "~/trpc/react";

export function AssetQuickActions() {
	const [ticker, setTicker] = useState("");
	const [showSuggest, setShowSuggest] = useState(false);
	const [priceMode, setPriceMode] = useState<"auto" | "manual">("auto");
	const [manualPrice, setManualPrice] = useState<string>("");
	const [quantity, setQuantity] = useState<number>(1);

	const utils = api.useUtils();
	const saveFund = api.assets.saveFundQuick.useMutation({ onSuccess: async () => utils.invalidate() });

	const dyQuery = api.assets.dy12m.useQuery(
		{ ticker },
		{ enabled: ticker.trim().length >= 3 },
	);

	const currentPriceQuery = api.assets.currentPrice.useQuery(
		{ ticker },
		{ enabled: ticker.trim().length >= 3, refetchInterval: 30000 },
	);

	const suggest = api.assets.suggest.useQuery(
		{ q: ticker, limit: 8 },
		{ enabled: ticker.trim().length >= 2 },
	);

	function todayIso(): string {
		const d = new Date();
		const mm = String(d.getMonth() + 1).padStart(2, "0");
		const dd = String(d.getDate()).padStart(2, "0");
		return `${d.getFullYear()}-${mm}-${dd}`;
	}

	const handleSave = async () => {
		if (ticker.trim().length < 3 || quantity <= 0) return;
		try {
			let price: number | undefined;
			if (priceMode === "auto") price = currentPriceQuery.data?.price;
			else price = Number(manualPrice);
			if (price == null || !isFinite(price) || price <= 0) return;
			await saveFund.mutateAsync({ ticker, quantity, price, date: todayIso() });
		} catch (err) {
			console.error("Erro ao salvar fundo:", err);
		}
	};

	return (
		<div className="w-full max-w-4xl border border-green-500/30 bg-black p-4 font-mono">
			<div className="flex items-center gap-2 border-b border-green-500/30 pb-2 mb-4">
				<span className="text-green-400">{">"}</span>
				<span className="text-green-300">./quick_asset_manager</span>
				<span className="text-green-500">--mode=interactive</span>
				<span className="text-green-300 animate-pulse ml-2">|</span>
			</div>
			<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
				<div className="space-y-2">
					<div className="text-green-500 text-sm"># Ticker do ativo</div>
					<div className="relative">
						<input
							value={ticker}
							onChange={(e) => { setTicker(e.target.value.toUpperCase()); setShowSuggest(true); }}
							placeholder="HGLG11"
							className="w-full bg-black border border-green-500/30 px-3 py-2 outline-none focus:border-green-400 text-green-300 placeholder-green-500/60"
						/>
						{showSuggest && suggest.data && suggest.data.length > 0 && (
							<div className="absolute z-20 mt-1 max-h-48 w-full overflow-auto bg-black border border-green-500/30">
								{suggest.data.map((s) => (
									<button
										key={s.ticker}
										onClick={() => { setTicker(s.ticker); setShowSuggest(false); }}
										className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-green-400/10 transition-colors"
									>
										<span className="text-green-300 font-bold">{s.ticker}</span>
										<span className="text-xs text-green-500/80">{s.name}</span>
									</button>
								))}
							</div>
						)}
					</div>
				</div>
				<div className="space-y-2">
					<div className="text-green-500 text-sm"># Quantidade</div>
					<input
						type="number"
						min={1}
						value={quantity}
						onChange={(e) => setQuantity(Number(e.target.value))}
						className="w-full bg-black border border-green-500/30 px-3 py-2 outline-none focus:border-green-400 text-green-300 placeholder-green-500/60"
						placeholder="100"
					/>
				</div>
			</div>

			<div className="flex items-center gap-3 flex-wrap">
				<button 
					onClick={() => setPriceMode("auto")} 
					className={`px-4 py-2 border transition-all ${
						priceMode === "auto" 
							? "border-green-400 bg-green-400/10 text-green-300" 
							: "border-green-500/30 bg-black text-green-500 hover:bg-green-400/5"
					}`}
				>
					[AUTO] Preço API
				</button>
				<button 
					onClick={() => setPriceMode("manual")} 
					className={`px-4 py-2 border transition-all ${
						priceMode === "manual" 
							? "border-green-400 bg-green-400/10 text-green-300" 
							: "border-green-500/30 bg-black text-green-500 hover:bg-green-400/5"
					}`}
				>
					[MANUAL] Preço Custom
				</button>
				{priceMode === "manual" && (
					<input 
						type="number" 
						step="0.01" 
						placeholder="R$ 0,00" 
						value={manualPrice} 
						onChange={(e) => setManualPrice(e.target.value)} 
						className="w-40 bg-black border border-green-500/30 px-3 py-2 outline-none focus:border-green-400 text-green-300 placeholder-green-500/60" 
					/>
				)}
			</div>

			{priceMode === "auto" && currentPriceQuery.data && (
				<div className="border border-green-500/30 bg-green-400/5 p-4">
					<div className="flex items-center gap-2 mb-2">
						<span className="text-green-400">[DATA]</span>
						<div className="text-sm text-green-300">Preço de Mercado (API)</div>
					</div>
					<div className="flex items-center justify-between">
						<div className="text-2xl font-bold text-green-300">R$ {currentPriceQuery.data.price.toFixed(2)}</div>
						<div className={`text-sm ${currentPriceQuery.data.change >= 0 ? 'text-green-400' : 'text-red-400'}`}>
							{currentPriceQuery.data.change >= 0 ? '+' : ''}{currentPriceQuery.data.change.toFixed(2)} 
							<span className="ml-1">({currentPriceQuery.data.changePercent.toFixed(2)}%)</span>
						</div>
					</div>
				</div>
			)}

			<div className="flex items-center justify-between">
				<button 
					onClick={handleSave} 
					disabled={saveFund.isPending || ticker.length < 3 || quantity <= 0} 
					className="border border-green-400 bg-green-400/10 px-6 py-3 text-green-300 hover:bg-green-400/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
				>
					<span>{saveFund.isPending ? "[SAVING]" : "[SAVE]"}</span>
					{saveFund.isPending ? "Processing..." : "Execute Save"}
				</button>
				<div className="text-right">
					<div className="text-sm text-green-500 font-medium">DY_12m:</div>
					<div className="text-2xl font-bold text-green-300">
						{dyQuery.isLoading ? "[LOADING]" : `${(dyQuery.data?.dy12m ?? 0).toFixed(3)}%`}
					</div>
				</div>
			</div>
		</div>
	);
}