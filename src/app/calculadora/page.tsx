"use client";

import { useMemo, useState } from "react";
import { api } from "~/trpc/react";

export default function CalculadoraPage() {
	const [modo, setModo] = useState<"FII" | "RF">("FII");

	return (
		<main className="min-h-screen bg-black">
			<div className="mx-auto max-w-6xl px-4 py-8 space-y-6 font-mono">
				<div className="flex items-center gap-3 border border-green-500/30 bg-green-400/5 p-4">
					<span className="text-green-400 animate-pulse">{">"}</span>
					<span className="text-green-300">lumos@system:~$</span>
					<span className="text-green-400">cd /calculators/</span>
					<span className="text-green-300 animate-pulse ml-2">|</span>
				</div>
				<div className="flex gap-4">
					<button 
						onClick={() => setModo("FII")} 
						className={`px-4 py-2 border transition-all ${
							modo === "FII" 
								? "border-green-400 bg-green-400/10 text-green-300" 
								: "border-green-500/30 bg-black text-green-500 hover:bg-green-400/5"
						}`}
					>
						./fii_calculator
					</button>
					<button 
						onClick={() => setModo("RF")} 
						className={`px-4 py-2 border transition-all ${
							modo === "RF" 
								? "border-green-400 bg-green-400/10 text-green-300" 
								: "border-green-500/30 bg-black text-green-500 hover:bg-green-400/5"
						}`}
					>
						./fixed_income_calc
					</button>
				</div>
				{modo === "FII" ? <CalcFII /> : <CalcRF />}
			</div>
		</main>
	);
}

function CalcFII() {
	const [precoAtual, setPrecoAtual] = useState(100);
	const [divBase, setDivBase] = useState(0.9);
	const [meses, setMeses] = useState(12);
	const [cenario, setCenario] = useState<"conservador" | "base" | "otimista">("base");
	const [reinvestir, setReinvestir] = useState(true);
	const [contrib, setContrib] = useState(0);
	const [qtdInicial, setQtdInicial] = useState(0);

	const q = api.calculators.fii.useQuery({
			ticker: "FII",
			contribuicaoMensal: contrib,
			meses,
			cenario,
			precoAtual,
			dividendoBase: divBase,
			reinvestir,
			qtdInicial,
		}, { keepPreviousData: true });

	const yoc = useMemo(() => (q.data ? q.data.yieldOnCostMensal : 0), [q.data]);

	return (
		<div className="border border-green-500/30 bg-black p-4">
			<div className="flex items-center gap-2 border-b border-green-500/30 pb-2 mb-4">
				<span className="text-green-400">{">"}</span>
				<span className="text-green-300">./fii_calculator</span>
				<span className="text-green-500">--interactive</span>
				<span className="text-green-300 animate-pulse ml-2">|</span>
			</div>
			<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
				<label className="space-y-2">
					<div className="text-green-500 text-sm"># Preço atual (R$)</div>
					<input 
						type="number" 
						value={precoAtual} 
						onChange={(e) => setPrecoAtual(Number(e.target.value))} 
						className="w-full bg-black border border-green-500/30 px-3 py-2 outline-none focus:border-green-400 text-green-300 placeholder-green-500/60"
					/>
				</label>
				<label className="space-y-2">
					<div className="text-green-500 text-sm"># Dividendo base (R$/cota/mês)</div>
					<input 
						type="number" 
						step="0.01" 
						value={divBase} 
						onChange={(e) => setDivBase(Number(e.target.value))} 
						className="w-full bg-black border border-green-500/30 px-3 py-2 outline-none focus:border-green-400 text-green-300 placeholder-green-500/60"
					/>
				</label>
				<label className="space-y-2">
					<div className="text-green-500 text-sm"># Período (meses)</div>
					<input 
						type="number" 
						value={meses} 
						onChange={(e) => setMeses(Number(e.target.value))} 
						className="w-full bg-black border border-green-500/30 px-3 py-2 outline-none focus:border-green-400 text-green-300 placeholder-green-500/60"
					/>
				</label>
				<label className="space-y-2">
					<div className="text-green-500 text-sm"># Cenário</div>
					<select 
						value={cenario} 
						onChange={(e) => setCenario(e.target.value as any)} 
						className="w-full bg-black border border-green-500/30 px-3 py-2 outline-none focus:border-green-400 text-green-300"
					>
						<option value="conservador">[CONSERVADOR] 90% rendimento</option>
						<option value="base">[BASE] 100% rendimento</option>
						<option value="otimista">[OTIMISTA] 110% rendimento</option>
					</select>
				</label>
				<label className="space-y-2">
					<div className="text-green-500 text-sm"># Reinvestir proventos</div>
					<div className="flex items-center gap-2">
						<input 
							type="checkbox" 
							checked={reinvestir} 
							onChange={(e) => setReinvestir(e.target.checked)} 
							className="accent-green-400"
						/>
						<span className="text-green-300">{reinvestir ? "[ENABLED]" : "[DISABLED]"}</span>
					</div>
				</label>
				<label className="space-y-2">
					<div className="text-green-500 text-sm"># Contribuição mensal (R$)</div>
					<input 
						type="number" 
						value={contrib} 
						onChange={(e) => setContrib(Number(e.target.value))} 
						className="w-full bg-black border border-green-500/30 px-3 py-2 outline-none focus:border-green-400 text-green-300 placeholder-green-500/60"
					/>
				</label>
				<label className="space-y-2">
					<div className="text-green-500 text-sm"># Quantidade inicial (cotas)</div>
					<input 
						type="number" 
						value={qtdInicial} 
						onChange={(e) => setQtdInicial(Number(e.target.value))} 
						className="w-full bg-black border border-green-500/30 px-3 py-2 outline-none focus:border-green-400 text-green-300 placeholder-green-500/60"
					/>
				</label>
			</div>
			<div className="border border-green-500/30 bg-green-400/5 p-4 mt-4">
				<div className="text-green-400 text-sm mb-2">[OUTPUT]</div>
				{q.isLoading ? (
					<div className="text-green-500">[PROCESSING...]</div>
				) : (
					<div className="grid grid-cols-3 gap-4 text-center">
						<div>
							<div className="text-green-500 text-xs">VALOR_FINAL</div>
							<div className="text-lg font-bold text-green-300">R$ {q.data?.valorFinal.toFixed(2)}</div>
						</div>
						<div>
							<div className="text-green-500 text-xs">COTAS_TOTAL</div>
							<div className="text-lg font-bold text-green-300">{q.data?.qtd}</div>
						</div>
						<div>
							<div className="text-green-500 text-xs">YOC_MENSAL</div>
							<div className="text-lg font-bold text-green-300">{(yoc * 100).toFixed(2)}%</div>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}

function CalcRF() {
	const [tipo, setTipo] = useState<"PRE" | "CDI" | "IPCA" | "LCI" | "LCA" | "EDUCA">("PRE");
	const [taxa, setTaxa] = useState(0.12);
	const [aporte, setAporte] = useState(1000);
	const [meses, setMeses] = useState(24);
	const [ipca, setIpca] = useState(0.004);
	const [cdi, setCdi] = useState(0.13);
	const [carencia, setCarencia] = useState(0);

	const q = api.calculators.rf.useQuery({ tipo, taxa, aporteInicial: aporte, meses, ipcaMensal: ipca, cdiAnual: cdi, carenciaMeses: carencia });

	return (
		<div className="border border-green-500/30 bg-black p-4">
			<div className="flex items-center gap-2 border-b border-green-500/30 pb-2 mb-4">
				<span className="text-green-400">{">"}</span>
				<span className="text-green-300">./fixed_income_calc</span>
				<span className="text-green-500">--interactive</span>
				<span className="text-green-300 animate-pulse ml-2">|</span>
			</div>
			<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
				<label className="space-y-2">
					<div className="text-green-500 text-sm"># Tipo de Investimento</div>
					<select 
						value={tipo} 
						onChange={(e) => setTipo(e.target.value as any)} 
						className="w-full bg-black border border-green-500/30 px-3 py-2 outline-none focus:border-green-400 text-green-300"
					>
						<option value="PRE">[PRE] Prefixado</option>
						<option value="CDI">[CDI] Pós CDI (%CDI)</option>
						<option value="IPCA">[IPCA] IPCA+spread</option>
						<option value="LCI">[LCI] LCI (isenta IR)</option>
						<option value="LCA">[LCA] LCA (isenta IR)</option>
						<option value="EDUCA">[EDUCA] EDUCA+ (IPCA+)</option>
					</select>
				</label>
				<label className="space-y-2">
					<div className="text-green-500 text-sm"># Taxa</div>
					<input 
						type="number" 
						step="0.0001" 
						value={taxa} 
						onChange={(e) => setTaxa(Number(e.target.value))} 
						className="w-full bg-black border border-green-500/30 px-3 py-2 outline-none focus:border-green-400 text-green-300 placeholder-green-500/60"
					/>
				</label>
				<label className="space-y-2">
					<div className="text-green-500 text-sm"># Aporte inicial (R$)</div>
					<input 
						type="number" 
						value={aporte} 
						onChange={(e) => setAporte(Number(e.target.value))} 
						className="w-full bg-black border border-green-500/30 px-3 py-2 outline-none focus:border-green-400 text-green-300 placeholder-green-500/60"
					/>
				</label>
				<label className="space-y-2">
					<div className="text-green-500 text-sm"># Período (meses)</div>
					<input 
						type="number" 
						value={meses} 
						onChange={(e) => setMeses(Number(e.target.value))} 
						className="w-full bg-black border border-green-500/30 px-3 py-2 outline-none focus:border-green-400 text-green-300 placeholder-green-500/60"
					/>
				</label>
				{(tipo === "IPCA" || tipo === "EDUCA") && (
					<label className="space-y-2">
						<div className="text-green-500 text-sm"># IPCA mensal (%)</div>
						<input 
							type="number" 
							step="0.0001" 
							value={ipca} 
							onChange={(e) => setIpca(Number(e.target.value))} 
							className="w-full bg-black border border-green-500/30 px-3 py-2 outline-none focus:border-green-400 text-green-300 placeholder-green-500/60"
						/>
					</label>
				)}
				{tipo === "CDI" && (
					<label className="space-y-2">
						<div className="text-green-500 text-sm"># CDI anual (%)</div>
						<input 
							type="number" 
							step="0.0001" 
							value={cdi} 
							onChange={(e) => setCdi(Number(e.target.value))} 
							className="w-full bg-black border border-green-500/30 px-3 py-2 outline-none focus:border-green-400 text-green-300 placeholder-green-500/60"
						/>
					</label>
				)}
				{tipo === "EDUCA" && (
					<label className="space-y-2">
						<div className="text-green-500 text-sm"># Carência (meses)</div>
						<input 
							type="number" 
							value={carencia} 
							onChange={(e) => setCarencia(Number(e.target.value))} 
							className="w-full bg-black border border-green-500/30 px-3 py-2 outline-none focus:border-green-400 text-green-300 placeholder-green-500/60"
						/>
					</label>
				)}
			</div>
			<div className="border border-green-500/30 bg-green-400/5 p-4 mt-4">
				<div className="text-green-400 text-sm mb-2">[OUTPUT]</div>
				{q.isLoading ? (
					<div className="text-green-500">[PROCESSING...]</div>
				) : (
					<div>
						<div className="text-2xl font-bold text-green-300">R$ {q.data?.valorFinal.toFixed(2)}</div>
						<div className="text-green-500 text-sm mt-1">
							Rendimento: R$ {((q.data?.valorFinal ?? 0) - aporte).toFixed(2)} 
							({(((q.data?.valorFinal ?? 0) / aporte - 1) * 100).toFixed(2)}%)
						</div>
						{tipo === "EDUCA" && carencia > 0 && (
							<div className="text-yellow-400 text-xs mt-2">
								[WARNING] Carência de {carencia} meses
							</div>
						)}
					</div>
				)}
			</div>
		</div>
	);
}


