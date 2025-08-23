import "~/styles/globals.css";

import type { Metadata } from "next";
import { Geist } from "next/font/google";

import { TRPCReactProvider } from "~/trpc/react";

export const metadata: Metadata = {
	title: "Lumos Terminal - Investment Manager",
	description: "Terminal-based investment management platform with FII analysis, fixed income calculators and portfolio tracking.",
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
		<html lang="pt-BR" className={`${geist.variable}`}>
			<body className="bg-black text-green-400 min-h-screen font-mono selection:bg-green-400/20">
				<TRPCReactProvider>
					<header className="border-b border-green-500/30 bg-black/90 backdrop-blur-sm sticky top-0 z-50">
						<div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
							<div className="font-bold text-lg flex items-center gap-2">
								<span className="text-green-400 animate-pulse">{">"}</span>
								<span className="text-green-400">lumos@terminal:~$</span>
								<span className="text-green-300 animate-pulse">_</span>
							</div>
							<nav className="flex gap-6 text-sm">
								<a href="/dashboard" className="text-green-400 hover:text-green-300 transition-colors font-medium hover:bg-green-400/10 px-2 py-1 rounded">./dashboard</a>
								<a href="/calculadora" className="text-green-400 hover:text-green-300 transition-colors font-medium hover:bg-green-400/10 px-2 py-1 rounded">./calculators</a>
							</nav>
						</div>
					</header>
					{children}
				</TRPCReactProvider>
			</body>
		</html>
	);
}
