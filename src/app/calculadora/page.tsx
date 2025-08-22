"use client";

import { useMemo, useState } from "react";
import { api } from "~/trpc/react";

export default function CalculadoraPage() {
	const [modo, setModo] = useState<"FII" | "RF">("FII");

	return (
		<main className="min-h-screen bg-gradient-to-b from-[#0b1020] to-[#0b0f19] text-white">
			<div className="mx-auto max-w-3xl px-4 py-10 space-y-8">
				<h1 className="text-3xl font-bold">Calculadoras</h1>
				<div className="flex gap-2">
					<button onClick={() => setModo("FII")} className={`rounded px-4 py-2 ${modo === "FII" ? "bg-white/20" : "bg-white/10 hover:bg-white/15"}`}>FII</button>
					<button onClick={() => setModo("RF")} className={`rounded px-4 py-2 ${modo === "RF" ? "bg-white/20" : "bg-white/10 hover:bg-white/15"}`}>Renda Fixa</button>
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
		<div className="space-y-4 rounded-xl border border-white/10 bg-white/5 p-4">
			<h2 className="text-xl font-semibold">FII</h2>
			<div className="grid grid-cols-1 gap-3 md:grid-cols-2">
				<label className="space-y-1">
					<div className="text-sm opacity-80">Preço atual (R$)</div>
					<input type="number" value={precoAtual} onChange={(e) => setPrecoAtual(Number(e.target.value))} className="w-full rounded bg-white/10 px-3 py-2" />
				</label>
				<label className="space-y-1">
					<div className="text-sm opacity-80">Dividendo base (R$/cota/mês)</div>
					<input type="number" step="0.01" value={divBase} onChange={(e) => setDivBase(Number(e.target.value))} className="w-full rounded bg-white/10 px-3 py-2" />
				</label>
				<label className="space-y-1">
					<div className="text-sm opacity-80">Meses</div>
					<input type="number" value={meses} onChange={(e) => setMeses(Number(e.target.value))} className="w-full rounded bg-white/10 px-3 py-2" />
				</label>
				<label className="space-y-1">
					<div className="text-sm opacity-80">Cenário</div>
					<select value={cenario} onChange={(e) => setCenario(e.target.value as any)} className="w-full rounded bg-white/10 px-3 py-2">
						<option value="conservador">Conservador</option>
						<option value="base">Base</option>
						<option value="otimista">Otimista</option>
					</select>
				</label>
				<label className="space-y-1">
					<div className="text-sm opacity-80">Reinvestir proventos</div>
					<input type="checkbox" checked={reinvestir} onChange={(e) => setReinvestir(e.target.checked)} />
				</label>
				<label className="space-y-1">
					<div className="text-sm opacity-80">Contribuição mensal (R$)</div>
					<input type="number" value={contrib} onChange={(e) => setContrib(Number(e.target.value))} className="w-full rounded bg-white/10 px-3 py-2" />
				</label>
				<label className="space-y-1">
					<div className="text-sm opacity-80">Qtd inicial (cotas)</div>
					<input type="number" value={qtdInicial} onChange={(e) => setQtdInicial(Number(e.target.value))} className="w-full rounded bg-white/10 px-3 py-2" />
				</label>
			</div>
			<div className="rounded bg-white/10 p-3">
				{q.isLoading ? "Calculando..." : (
					<div className="grid grid-cols-3 gap-2 text-center">
						<div><div className="text-sm opacity-80">Valor final</div><div className="text-xl font-bold">R$ {q.data?.valorFinal.toFixed(2)}</div></div>
						<div><div className="text-sm opacity-80">Cotas</div><div className="text-xl font-bold">{q.data?.qtd}</div></div>
						<div><div className="text-sm opacity-80">Yield-on-cost mensal</div><div className="text-xl font-bold">{(yoc * 100).toFixed(2)}%</div></div>
					</div>
				)}
			</div>
		</div>
	);
}

function CalcRF() {
	const [tipo, setTipo] = useState<"PRE" | "CDI" | "IPCA">("PRE");
	const [taxa, setTaxa] = useState(0.12);
	const [aporte, setAporte] = useState(1000);
	const [meses, setMeses] = useState(24);
	const [ipca, setIpca] = useState(0.004);
	const [cdi, setCdi] = useState(0.13);

	const q = api.calculators.rf.useQuery({ tipo, taxa, aporteInicial: aporte, meses, ipcaMensal: ipca, cdiAnual: cdi });

	return (
		<div className="space-y-4 rounded-xl border border-white/10 bg-white/5 p-4">
			<h2 className="text-xl font-semibold">Renda Fixa</h2>
			<div className="grid grid-cols-1 gap-3 md:grid-cols-2">
				<label className="space-y-1">
					<div className="text-sm opacity-80">Tipo</div>
					<select value={tipo} onChange={(e) => setTipo(e.target.value as any)} className="w-full rounded bg-white/10 px-3 py-2">
						<option value="PRE">Prefixado</option>
						<option value="CDI">Pós CDI (%CDI)</option>
						<option value="IPCA">IPCA+spread</option>
					</select>
				</label>
				<label className="space-y-1">
					<div className="text-sm opacity-80">Taxa</div>
					<input type="number" step="0.0001" value={taxa} onChange={(e) => setTaxa(Number(e.target.value))} className="w-full rounded bg-white/10 px-3 py-2" />
				</label>
				<label className="space-y-1">
					<div className="text-sm opacity-80">Aporte inicial (R$)</div>
					<input type="number" value={aporte} onChange={(e) => setAporte(Number(e.target.value))} className="w-full rounded bg-white/10 px-3 py-2" />
				</label>
				<label className="space-y-1">
					<div className="text-sm opacity-80">Meses</div>
					<input type="number" value={meses} onChange={(e) => setMeses(Number(e.target.value))} className="w-full rounded bg-white/10 px-3 py-2" />
				</label>
				<label className="space-y-1">
					<div className="text-sm opacity-80">IPCA mensal (ex 0.004)</div>
					<input type="number" step="0.0001" value={ipca} onChange={(e) => setIpca(Number(e.target.value))} className="w-full rounded bg-white/10 px-3 py-2" />
				</label>
				<label className="space-y-1">
					<div className="text-sm opacity-80">CDI anual (ex 0.13)</div>
					<input type="number" step="0.0001" value={cdi} onChange={(e) => setCdi(Number(e.target.value))} className="w-full rounded bg-white/10 px-3 py-2" />
				</label>
			</div>
			<div className="rounded bg-white/10 p-3">
				{q.isLoading ? "Calculando..." : (
					<div className="text-center text-xl font-bold">Valor final: R$ {q.data?.valorFinal.toFixed(2)}</div>
				)}
			</div>
		</div>
	);
}


