import { api } from "~/trpc/server";
import DashboardPage from "./page.client";

export default async function DashboardPageWrapper() {
	const qc = await api.assets.quickSummary();
	const pl = qc.mtmTotal - qc.investedTotal;
	const plPercent = qc.investedTotal > 0 ? (pl / qc.investedTotal) * 100 : 0;

	const dashboardData = {
		investedTotal: qc.investedTotal,
		mtmTotal: qc.mtmTotal,
		pl: pl,
		plPercent: plPercent,
		items: qc.items
	};

	return <DashboardPage data={dashboardData} />;
}