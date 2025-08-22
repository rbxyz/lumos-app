import "~/styles/globals.css";

import type { Metadata } from "next";
import { Geist } from "next/font/google";

import { TRPCReactProvider } from "~/trpc/react";

export const metadata: Metadata = {
	title: "Lumos Finance",
	description: "Finanças pessoais com foco em FIIs e Renda Fixa",
	icons: [{ rel: "icon", url: "/favicon.ico" }],
};

const geist = Geist({
	subsets: ["latin"],
	variable: "--font-geist-sans",
});

export default function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<html lang="en" className={`${geist.variable}`}>
			<body>
				<TRPCReactProvider>
					<header className="border-b border-white/10 bg-black/20">
						<div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 text-white">
							<div className="font-semibold">Lumos</div>
							<nav className="flex gap-4 text-sm opacity-90">
								<a href="/dashboard" className="hover:opacity-100">Dashboard</a>
								<a href="/calculadora" className="hover:opacity-100">Calculadoras</a>
							</nav>
						</div>
					</header>
					{children}
				</TRPCReactProvider>
			</body>
		</html>
	);
}
