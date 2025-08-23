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

// Novo componente para gerenciamento de preços em tempo real
export function RealTimePriceManager() {
	const [ticker, setTicker] = useState("");
	const [currentPrice, setCurrentPrice] = useState<any>(null);
	const [savedPrices, setSavedPrices] = useState<any[]>([]);
	const [isLoading, setIsLoading] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const [showSaved, setShowSaved] = useState(false);

	const utils = api.useUtils();
	const setManualPrice = api.assets.setManualPrice.useMutation();

	// Buscar preço atual
	const handleGetPrice = async () => {
		if (!ticker.trim()) return;
		setIsLoading(true);
		try {
			const result = await utils.assets.currentPrice.fetch({ ticker: ticker.toUpperCase() });
			setCurrentPrice(result);
		} catch (error) {
			console.error("Erro ao buscar preço:", error);
			setCurrentPrice(null);
		} finally {
			setIsLoading(false);
		}
	};

	// Salvar preço no banco
	const handleSavePrice = async () => {
		if (!currentPrice) return;
		setIsSaving(true);
		try {
			await setManualPrice.mutateAsync({
				ticker: currentPrice.ticker,
				price: currentPrice.price,
			});
			// Adicionar aos preços salvos localmente
			setSavedPrices(prev => [...prev, {
				...currentPrice,
				savedAt: new Date().toISOString(),
				provider: "manual"
			}]);
			setShowSaved(true);
		} catch (error) {
			console.error("Erro ao salvar preço:", error);
		} finally {
			setIsSaving(false);
		}
	};

	// Buscar preços salvos do banco
	const handleLoadSavedPrices = async () => {
		try {
			const savedPricesData = await utils.assets.savedPrices.fetch();
			setSavedPrices(savedPricesData);
			setShowSaved(true);
		} catch (error) {
			console.error("Erro ao carregar preços salvos:", error);
		}
	};

	return (
		<div className="w-full border border-green-500/30 bg-black p-4 font-mono">
			<div className="flex items-center gap-2 border-b border-green-500/30 pb-2 mb-4">
				<span className="text-green-400">{">"}</span>
				<span className="text-green-300">./real_time_price_manager</span>
				<span className="text-green-500">--mode=interactive</span>
				<span className="text-green-300 animate-pulse ml-2">|</span>
			</div>

			{/* Seção de consulta de preço */}
			<div className="space-y-4 mb-6">
				<div className="text-green-500 text-sm"># Consulta de preço em tempo real</div>
				<div className="flex gap-2">
					<input
						value={ticker}
						onChange={(e) => setTicker(e.target.value.toUpperCase())}
						placeholder="TICKER (ex: PETR4)"
						className="flex-1 bg-black border border-green-500/30 px-3 py-2 outline-none focus:border-green-400 text-green-300 placeholder-green-500/60"
					/>
					<button
						onClick={handleGetPrice}
						disabled={isLoading || !ticker.trim()}
						className="border border-green-400 bg-green-400/10 px-4 py-2 text-green-300 hover:bg-green-400/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
					>
						{isLoading ? "[BUSCANDO]" : "[BUSCAR PREÇO]"}
					</button>
				</div>

				{/* Resultado da consulta */}
				{currentPrice && (
					<div className="border border-green-500/30 bg-green-400/5 p-4">
						<div className="flex items-center gap-2 mb-2">
							<span className="text-green-400">[RESULTADO]</span>
							<div className="text-sm text-green-300">Preço encontrado via {currentPrice.provider || 'API'}</div>
						</div>
						<div className="grid grid-cols-2 gap-4">
							<div>
								<div className="text-2xl font-bold text-green-300">R$ {currentPrice.price.toFixed(2)}</div>
								<div className="text-sm text-green-500">Ticker: {currentPrice.ticker}</div>
							</div>
							<div className="text-right">
								<div className={`text-sm ${currentPrice.change >= 0 ? 'text-green-400' : 'text-red-400'}`}>
									{currentPrice.change >= 0 ? '+' : ''}{currentPrice.change?.toFixed(2) || '0.00'}
									<span className="ml-1">({currentPrice.changePercent?.toFixed(2) || '0.00'}%)</span>
								</div>
								<button
									onClick={handleSavePrice}
									disabled={isSaving}
									className="mt-2 border border-green-400 bg-green-400/10 px-4 py-1 text-green-300 hover:bg-green-400/20 disabled:opacity-50 text-sm"
								>
									{isSaving ? "[SALVANDO]" : "[SALVAR NO BANCO]"}
								</button>
							</div>
						</div>
					</div>
				)}
			</div>

			{/* Seção de preços salvos */}
			<div className="space-y-4">
				<div className="flex items-center justify-between">
					<div className="text-green-500 text-sm"># Preços salvos no banco</div>
					<button
						onClick={handleLoadSavedPrices}
						className="border border-green-500/30 bg-black px-3 py-1 text-green-500 hover:bg-green-400/5 text-sm transition-all"
					>
						[CARREGAR SALVOS]
					</button>
				</div>

				{showSaved && savedPrices.length > 0 && (
					<div className="border border-green-500/30 bg-black overflow-hidden">
						<div className="px-4 py-2 border-b border-green-500/30 bg-green-400/5">
							<div className="flex items-center gap-2">
								<span className="text-green-400">{">"}</span>
								<span className="text-green-300">cat</span>
								<span className="text-green-400">./saved_prices.txt</span>
								<span className="text-green-300 animate-pulse ml-2">|</span>
							</div>
						</div>
						<div className="overflow-x-auto">
							<table className="min-w-full text-sm">
								<thead className="bg-green-400/10">
									<tr className="text-green-500">
										<th className="px-3 py-2 text-left">TICKER</th>
										<th className="px-3 py-2 text-right">PREÇO ATUAL</th>
										<th className="px-3 py-2 text-right">VARIAÇÃO</th>
										<th className="px-3 py-2 text-right">% VAR.</th>
										<th className="px-3 py-2 text-right">PROVIDER</th>
										<th className="px-3 py-2 text-right">ÚLTIMA ATUALIZAÇÃO</th>
									</tr>
								</thead>
								<tbody>
									{savedPrices.map((price, i) => (
										<tr key={price.ticker || i} className={`${i % 2 === 0 ? 'bg-green-400/5' : 'bg-black'} hover:bg-green-400/10 transition-colors`}>
											<td className="px-3 py-2 text-green-300 font-bold">{price.ticker}</td>
											<td className="px-3 py-2 text-right text-green-300">
												R$ {(price.price || 0).toFixed(2)}
											</td>
											<td className={`px-3 py-2 text-right ${(price.change || 0) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
												{(price.change || 0) >= 0 ? '+' : ''}{(price.change || 0).toFixed(2)}
											</td>
											<td className={`px-3 py-2 text-right ${(price.changePercent || 0) >= 0 ? 'text-green-500' : 'text-red-400'}`}>
												{(price.changePercent || 0) >= 0 ? '+' : ''}{(price.changePercent || 0).toFixed(2)}%
											</td>
											<td className="px-3 py-2 text-right text-green-500/60 text-xs">
												{price.provider || 'N/A'}
											</td>
											<td className="px-3 py-2 text-right text-green-500/60 text-xs">
												{price.lastUpdated ? new Date(price.lastUpdated).toLocaleDateString('pt-BR') : 'N/A'}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</div>
				)}

				{showSaved && savedPrices.length === 0 && (
					<div className="border border-green-500/30 bg-black p-4 text-center">
						<div className="text-green-500/60">Nenhum preço salvo encontrado</div>
						<div className="text-green-500/40 text-sm mt-1">Use a busca acima e salve alguns preços para vê-los aqui</div>
					</div>
				)}
			</div>
		</div>
	);
}