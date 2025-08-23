import { z } from "zod";
import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";

export const calculatorsRouter = createTRPCRouter({
	fii: publicProcedure
		.input(
			z.object({
				ticker: z.string().min(3),
				contribuicaoMensal: z.number().nonnegative().default(0),
				meses: z.number().min(1).max(600),
				cenario: z.enum(["conservador", "base", "otimista"]).default("base"),
				precoAtual: z.number().positive(),
				dividendoBase: z.number().nonnegative(), // em R$/cota/mês
				reinvestir: z.boolean().default(true),
				qtdInicial: z.number().nonnegative().default(0),
			})
		)
		.query(({ input }) => {
			const p = input.precoAtual;
			const mult = input.cenario === "conservador" ? 0.9 : input.cenario === "otimista" ? 1.1 : 1.0;
			const divMes = input.dividendoBase * mult;
			let qtd = input.qtdInicial;
			let caixa = 0;
			for (let m = 0; m < input.meses; m++) {
				caixa += qtd * divMes; // provento do mês
				if (input.reinvestir) {
					const aporte = input.contribuicaoMensal + caixa;
					const comp = Math.floor(aporte / p);
					qtd += comp;
					caixa = aporte - comp * p;
				} else {
					caixa += input.contribuicaoMensal;
				}
			}
			const valorFinal = qtd * p + caixa;
			return { valorFinal, qtd, caixa, yieldOnCostMensal: qtd ? (divMes * qtd) / p : 0 };
		}),

	rf: publicProcedure
		.input(
			z.object({
				tipo: z.enum(["PRE", "CDI", "IPCA", "LCI", "LCA", "EDUCA"]),
				taxa: z.number().nonnegative(), // PRE: a.a.; CDI: multiplicador; IPCA/EDUCA: spread a.a.
				aporteInicial: z.number().nonnegative(),
				meses: z.number().min(1).max(1200),
				ipcaMensal: z.number().nonnegative().default(0.004), // 0.4%/m default
				cdiAnual: z.number().nonnegative().default(0.13),
				carenciaMeses: z.number().nonnegative().default(0),
			})
		)
		.query(({ input }) => {
			const n = input.meses;
			let vf = input.aporteInicial;
			if (input.tipo === "PRE") {
				const i = input.taxa / 12;
				vf = input.aporteInicial * Math.pow(1 + i, n);
			} else if (input.tipo === "CDI") {
				const cdiMensal = Math.pow(1 + input.cdiAnual, 1 / 12) - 1;
				const i = cdiMensal * input.taxa; // taxa como %CDI (ex.: 1.1 => 110% CDI)
				vf = input.aporteInicial * Math.pow(1 + i, n);
			} else if (input.tipo === "IPCA") {
				const spreadMensal = Math.pow(1 + input.taxa, 1 / 12) - 1;
				const ipca = input.ipcaMensal;
				let v = input.aporteInicial;
				for (let m = 0; m < n; m++) v *= (1 + ipca) * (1 + spreadMensal);
				vf = v;
			} else if (input.tipo === "LCI" || input.tipo === "LCA") {
				// Isentas de IR: tratar como PRE com taxa efetiva mensal i = taxa/12
				const i = input.taxa / 12;
				vf = input.aporteInicial * Math.pow(1 + i, n);
			} else if (input.tipo === "EDUCA") {
				// Modelo tipo IPCA+, mas permitir carência simples: sem resgate até carenciaMeses
				const spreadMensal = Math.pow(1 + input.taxa, 1 / 12) - 1;
				const ipca = input.ipcaMensal;
				let v = input.aporteInicial;
				for (let m = 0; m < n; m++) {
					v *= (1 + ipca) * (1 + spreadMensal);
				}
				vf = v; // carência não altera valor final, mas pode ser usada na UI para bloquear resgate
			}
			return { valorFinal: vf };
		}),
});


