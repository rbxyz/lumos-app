import { AssetQuickActions } from "~/app/_components/AssetQuickActions";
import { AssetList } from "~/app/_components/AssetList";
import { HydrateClient } from "~/trpc/server";

export default async function DashboardPage() {
	return (
		<HydrateClient>
			<main className="min-h-screen bg-gradient-to-b from-[#0b1020] to-[#0b0f19] text-white">
				<div className="mx-auto max-w-5xl px-4 py-10 space-y-8">
					<h1 className="text-3xl font-bold">Dashboard</h1>
					<AssetQuickActions />

					<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
						<div className="rounded-xl border border-white/10 bg-white/5 p-4">Patrimônio (em breve)</div>
						<div className="rounded-xl border border-white/10 bg-white/5 p-4">P&L (em breve)</div>
						<div className="rounded-xl border border-white/10 bg-white/5 p-4">DY por ativo (em breve)</div>
					</div>

					<AssetList />
				</div>
			</main>
		</HydrateClient>
	);
}


