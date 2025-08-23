"use client";

import { useEffect, useRef, useState } from "react";
import { AssetQuickActions } from "~/app/_components/AssetQuickActions";

export default function HomePage() {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [isZooming, setIsZooming] = useState(false);
	const [cardScale, setCardScale] = useState(0.8);
	const [cardOpacity, setCardOpacity] = useState(0);
	const [cardBlur, setCardBlur] = useState(2);
	const [showDashboard, setShowDashboard] = useState(false);
	const [dashboardCardsScale, setDashboardCardsScale] = useState(0.8);
	const [dashboardCardsOpacity, setDashboardCardsOpacity] = useState(0);
	const [dashboardCardsBlur, setDashboardCardsBlur] = useState(2);

	// Mock data for dashboard
	const mockDashboardData = {
		investedTotal: 150000.00,
		mtmTotal: 165000.00,
		pl: 15000.00,
		plPercent: 10.0,
		items: [
			{ ticker: 'PETR4', quantity: 100, avgPrice: 25.50, lastPrice: 28.30, invested: 2550.00, mtm: 2830.00 },
			{ ticker: 'VALE3', quantity: 50, avgPrice: 45.20, lastPrice: 48.75, invested: 2260.00, mtm: 2437.50 },
			{ ticker: 'ITUB4', quantity: 200, avgPrice: 22.80, lastPrice: 24.15, invested: 4560.00, mtm: 4830.00 },
			{ ticker: 'WEGE3', quantity: 75, avgPrice: 35.40, lastPrice: 38.90, invested: 2655.00, mtm: 2917.50 },
			{ ticker: 'BBDC4', quantity: 150, avgPrice: 18.25, lastPrice: 19.80, invested: 2737.50, mtm: 2970.00 }
		]
	};

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;

		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		// Set canvas size
		const resize = () => {
			canvas.width = window.innerWidth;
			canvas.height = window.innerHeight;
		};
		resize();
		window.addEventListener("resize", resize);

		// Create 3D sphere of connected points
		const pointCount = 128;
		const radius = 200;
		const points: { x: number; y: number; z: number }[] = [];

		// Create points on a sphere with better distribution (Fibonacci sphere algorithm)
		const goldenRatio = (1 + Math.sqrt(5)) / 2;
		for (let i = 0; i < pointCount; i++) {
			const y = 1 - (i / (pointCount - 1)) * 2; // y goes from 1 to -1
			const radiusAtY = Math.sqrt(1 - y * y); // radius at y

			const theta = goldenRatio * i * Math.PI * 2; // golden angle increment

			const x = radiusAtY * Math.cos(theta) * radius;
			const z = radiusAtY * Math.sin(theta) * radius;
			const yCoord = y * radius;

			points.push({ x, y: yCoord, z });
		}

		// 3D projection function
		const project3D = (point: { x: number; y: number; z: number }, centerX: number, centerY: number) => {
			const distance = 800;
			const focalLength = 400;
			const scale = focalLength / (focalLength + point.z + distance);

			return {
				x: (point.x * scale) + centerX,
				y: (point.y * scale) + centerY,
				scale: scale,
				depth: point.z
			};
		};

		// 3D rotation functions
		const rotateX = (point: { x: number; y: number; z: number }, angle: number) => {
			const cos = Math.cos(angle);
			const sin = Math.sin(angle);
			return {
				x: point.x,
				y: point.y * cos - point.z * sin,
				z: point.y * sin + point.z * cos
			};
		};

		const rotateY = (point: { x: number; y: number; z: number }, angle: number) => {
			const cos = Math.cos(angle);
			const sin = Math.sin(angle);
			return {
				x: point.x * cos + point.z * sin,
				y: point.y,
				z: -point.x * sin + point.z * cos
			};
		};

		const rotateZ = (point: { x: number; y: number; z: number }, angle: number) => {
			const cos = Math.cos(angle);
			const sin = Math.sin(angle);
			return {
				x: point.x * cos - point.y * sin,
				y: point.x * sin + point.y * cos,
				z: point.z
			};
		};

		// Animation variables
		let time = 0;
		let zoomProgress = 0;
		let scale = 1;
		let revealProgress = 0;
		let fadeProgress = 0;
		let revealDelay = 0;
		let dashboardRevealProgress = 0;
		let dashboardFadeProgress = 0;
		let dashboardRevealDelay = 0;

		const animate = () => {
			const centerX = canvas.width / 2;
			const centerY = canvas.height / 2;

			// Clear canvas with gradient background
			const bgGradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, Math.max(canvas.width, canvas.height) / 2);
			bgGradient.addColorStop(0, "rgba(0, 0, 0, 1)");
			bgGradient.addColorStop(0.5, "rgba(5, 5, 10, 1)");
			bgGradient.addColorStop(1, "rgba(0, 0, 0, 1)");
			ctx.fillStyle = bgGradient;
			ctx.fillRect(0, 0, canvas.width, canvas.height);

			time += 0.01;

			// Small delay before starting card reveal (only if not showing dashboard)
			if (!showDashboard && revealDelay < 30) {
				revealDelay++;
			}

			// Handle gradual reveal animation for initial cards (only if not showing dashboard)
			if (!showDashboard && revealProgress < 1) {
				revealProgress += 0.003;
				const easeProgress = 1 - Math.pow(1 - revealProgress, 4);
				const newCardScale = 0.8 + (0.2 * easeProgress);
				setCardScale(newCardScale);
			}

			// Handle fade-in animation for initial cards (only if not showing dashboard)
			if (!showDashboard && revealProgress > 0.1 && fadeProgress < 1) {
				fadeProgress += 0.005;
				const easeFadeProgress = 1 - Math.pow(1 - fadeProgress, 3);
				const newCardOpacity = easeFadeProgress * 0.95;
				setCardOpacity(newCardOpacity);
				const newCardBlur = 2 * (1 - easeFadeProgress);
				setCardBlur(newCardBlur);
			}

			// Handle dashboard cards reveal (only when showing dashboard)
			if (showDashboard && dashboardRevealDelay < 30) {
				dashboardRevealDelay++;
			}

			if (showDashboard && dashboardRevealProgress < 1) {
				dashboardRevealProgress += 0.003;
				const easeProgress = 1 - Math.pow(1 - dashboardRevealProgress, 4);
				const newDashboardCardScale = 0.8 + (0.2 * easeProgress);
				setDashboardCardsScale(newDashboardCardScale);
			}

			if (showDashboard && dashboardRevealProgress > 0.1 && dashboardFadeProgress < 1) {
				dashboardFadeProgress += 0.005;
				const easeFadeProgress = 1 - Math.pow(1 - dashboardFadeProgress, 3);
				const newDashboardCardOpacity = easeFadeProgress * 0.95;
				setDashboardCardsOpacity(newDashboardCardOpacity);
				const newDashboardCardBlur = 2 * (1 - easeFadeProgress);
				setDashboardCardsBlur(newDashboardCardBlur);
			}

			// Handle zoom animation
			if (isZooming && zoomProgress < 1) {
				zoomProgress += 0.02;
				const easeProgress = 1 - Math.pow(1 - zoomProgress, 3); // Ease out cubic
				scale = 1 + easeProgress * 2; // Scale from 1 to 3
			}

			// Save context for scaling
			ctx.save();
			ctx.translate(centerX, centerY);
			ctx.scale(scale, scale);
			ctx.translate(-centerX, -centerY);

			// Sort points by depth for proper 3D rendering
			const rotatedPoints = points.map(point => {
				let rotated = rotateX(point, time * 0.2);
				rotated = rotateY(rotated, time * 0.15);
				rotated = rotateZ(rotated, time * 0.08);
				return rotated;
			});

			const projectedPoints = rotatedPoints.map(point => project3D(point, centerX, centerY));

			// Sort by depth (draw farthest first)
			const sortedIndices = projectedPoints
				.map((point, index) => ({ index, depth: point?.depth || 0 }))
				.sort((a, b) => b.depth - a.depth);

			// Draw connecting lines with depth-based opacity
			ctx.lineWidth = 2.5;

			// Connect nearby points in 3D space (not just sequential)
			const connectionDistance = 80; // Maximum distance for connections
			for (let i = 0; i < sortedIndices.length; i++) {
				const currentIndex = sortedIndices[i]!.index;
				const current = rotatedPoints[currentIndex];
				const currentProjected = projectedPoints[currentIndex];

				if (!current || !currentProjected) continue;

				// Find nearby points to connect
				for (let j = i + 1; j < sortedIndices.length; j++) {
					const nextIndex = sortedIndices[j]!.index;
					const next = rotatedPoints[nextIndex];
					const nextProjected = projectedPoints[nextIndex];

					if (!next || !nextProjected) continue;

					// Calculate 3D distance
					const dx = current.x - next.x;
					const dy = current.y - next.y;
					const dz = current.z - next.z;
					const distance3D = Math.sqrt(dx * dx + dy * dy + dz * dz);

					if (distance3D < connectionDistance) {
						// Depth-based opacity and color
						const avgDepth = (currentProjected.depth + nextProjected.depth) / 2;
						const opacity = 0.2 + (avgDepth + 400) / 800 * 0.6;
						const brightness = 0.5 + avgDepth / 500 * 0.5;
						const connectionStrength = 1 - (distance3D / connectionDistance);

						ctx.strokeStyle = `rgba(${Math.floor(34 * brightness)}, ${Math.floor(197 * brightness)}, ${Math.floor(94 * brightness)}, ${opacity * connectionStrength * 0.7})`;

						ctx.beginPath();
						ctx.moveTo(currentProjected.x, currentProjected.y);
						ctx.lineTo(nextProjected.x, nextProjected.y);
						ctx.stroke();
					}
				}
			}

			// Draw points with 3D lighting effect
			sortedIndices.forEach(({ index }) => {
				const point = projectedPoints[index];
				const originalPoint = rotatedPoints[index];

				if (!point || !originalPoint) return;

				// Calculate lighting based on 3D position
				const lightDirection = { x: 1, y: -1, z: 1 };
				const normalLength = Math.sqrt(originalPoint.x**2 + originalPoint.y**2 + originalPoint.z**2);
				const normalizedNormal = {
					x: originalPoint.x / normalLength,
					y: originalPoint.y / normalLength,
					z: originalPoint.z / normalLength
				};

				const dotProduct = Math.max(0,
					normalizedNormal.x * lightDirection.x +
					normalizedNormal.y * lightDirection.y +
					normalizedNormal.z * lightDirection.z
				);

				const lightingIntensity = 0.3 + 0.7 * dotProduct;
				const pulse = 0.5 + 0.5 * Math.sin(time * 2 + index * 0.3);
				const pointSize = (5 + pulse * 6) * point.scale;

				// Draw point with lighting
				const r = Math.floor(34 * lightingIntensity);
				const g = Math.floor(197 * lightingIntensity);
				const b = Math.floor(94 * lightingIntensity);

				ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${point.scale * 0.9})`;
				ctx.beginPath();
				ctx.arc(point.x, point.y, pointSize, 0, Math.PI * 2);
				ctx.fill();

				// Add glow effect for brighter points
				if (lightingIntensity > 0.7) {
					ctx.shadowColor = `rgba(${r}, ${g}, ${b}, 0.6)`;
					ctx.shadowBlur = 8 * point.scale;
					ctx.beginPath();
					ctx.arc(point.x, point.y, pointSize + 2, 0, Math.PI * 2);
					ctx.fill();
					ctx.shadowBlur = 0;
				}
			});

			ctx.restore();

			requestAnimationFrame(animate);
		};

		animate();

		return () => {
			window.removeEventListener("resize", resize);
		};
	}, [isZooming]);

	const handleEnter = () => {
		setIsZooming(true);
		// Show dashboard after zoom animation
		setTimeout(() => {
			setShowDashboard(true);
			setIsZooming(false);
		}, 1000);
	};

	return (
		<div className="relative min-h-screen bg-black overflow-hidden">
			<canvas
				ref={canvasRef}
				className="absolute inset-0 w-full h-full"
			/>

			{/* Initial Page Content */}
			{!showDashboard && (
				<div className="relative z-10 flex flex-col items-center justify-center min-h-screen text-center px-4">
					<div
						className="mb-8 font-mono transition-all duration-150 ease-out"
						style={{
							transform: `scale(${cardScale})`,
							transformOrigin: 'center center',
							opacity: cardOpacity,
							filter: `blur(${cardBlur}px)`
						}}
					>
						<div className="text-green-400 text-sm mb-2">
							<span className="animate-pulse">{">"}</span> lumos@neural-net:~$ ./initialize_system
						</div>
						<div className="text-green-300 text-6xl font-bold mb-4 tracking-wider">
							LUMOS
						</div>
						<div className="text-green-500 text-lg tracking-widest">
							NEURAL INVESTMENT SYSTEM
						</div>
						<div className="text-green-600 text-sm mt-2">
							[AI-POWERED PORTFOLIO MANAGEMENT]
						</div>
					</div>

					<div
						className="space-y-4 font-mono transition-all duration-150 ease-out"
						style={{
							transform: `scale(${cardScale})`,
							transformOrigin: 'center center',
							opacity: cardOpacity,
							filter: `blur(${cardBlur}px)`
						}}
					>
						<div className="text-green-500 text-sm">
							System Status: <span className="text-green-300 animate-pulse">[ONLINE]</span>
						</div>
						<div className="text-green-500 text-sm">
							Neural Network: <span className="text-green-300 animate-pulse">[ACTIVE]</span>
						</div>
						<div className="text-green-500 text-sm">
							Market Connection: <span className="text-green-300 animate-pulse">[ESTABLISHED]</span>
						</div>
					</div>

					<div
						className="mt-12 transition-all duration-150 ease-out"
						style={{
							transform: `scale(${cardScale})`,
							transformOrigin: 'center center',
							opacity: cardOpacity,
							filter: `blur(${cardBlur}px)`
						}}
					>
						<button
							onClick={handleEnter}
							className="inline-block border-2 border-green-400 bg-green-400/10 hover:bg-green-400/20 text-green-300 font-mono font-bold px-8 py-4 transition-all duration-300 hover:scale-105 hover:shadow-lg hover:shadow-green-400/20"
						>
							<span className="text-green-400">[ENTER]</span> ACCESS TERMINAL
						</button>
					</div>

					<div
						className="mt-8 text-green-600 text-xs font-mono transition-all duration-150 ease-out"
						style={{
							transform: `scale(${cardScale})`,
							transformOrigin: 'center center',
							opacity: cardOpacity,
							filter: `blur(${cardBlur}px)`
						}}
					>
						<div>// Neural pathways optimizing...</div>
						<div>// Market analysis in progress...</div>
						<div>// Portfolio intelligence ready</div>
					</div>
				</div>
			)}

			{/* Dashboard Content */}
			{showDashboard && (
				<div className="relative z-10">
					<div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
						<div
							className="flex items-center gap-3 border border-green-500/30 bg-green-400/5 p-4 rounded font-mono transition-all duration-150 ease-out"
							style={{
								transform: `scale(${dashboardCardsScale})`,
								transformOrigin: 'center center',
								opacity: dashboardCardsOpacity,
								filter: `blur(${dashboardCardsBlur}px)`
							}}
						>
							<span className="text-green-400 animate-pulse">{">"}</span>
							<span className="text-green-300">lumos@system:~$</span>
							<span className="text-green-400">ls -la /dashboard/</span>
							<span className="text-green-300 animate-pulse ml-2">|</span>
						</div>

						<div
							className="transition-all duration-150 ease-out"
							style={{
								transform: `scale(${dashboardCardsScale})`,
								transformOrigin: 'center center',
								opacity: dashboardCardsOpacity,
								filter: `blur(${dashboardCardsBlur}px)`
							}}
						>
							<AssetQuickActions />
						</div>

						<div className="grid grid-cols-1 gap-4 md:grid-cols-3 font-mono">
							<div
								className="border border-green-500/30 bg-black p-4 transition-all duration-150 ease-out"
								style={{
									transform: `scale(${dashboardCardsScale})`,
									transformOrigin: 'center center',
									opacity: dashboardCardsOpacity,
									filter: `blur(${dashboardCardsBlur}px)`
								}}
							>
								<div className="text-green-500 text-xs mb-1">drwxr-xr-x 1 lumos lumos</div>
								<div className="text-green-400 text-sm font-bold">./invested_total</div>
								<div className="text-green-300 text-2xl font-bold mt-2">R$ {mockDashboardData.investedTotal.toFixed(2)}</div>
								<div className="text-green-500/60 text-xs mt-1"># Total investido na carteira</div>
							</div>

							<div
								className="border border-green-500/30 bg-black p-4 transition-all duration-150 ease-out"
								style={{
									transform: `scale(${dashboardCardsScale})`,
									transformOrigin: 'center center',
									opacity: dashboardCardsOpacity,
									filter: `blur(${dashboardCardsBlur}px)`
								}}
							>
								<div className="text-green-500 text-xs mb-1">drwxr-xr-x 1 lumos lumos</div>
								<div className="text-green-400 text-sm font-bold">./mtm_total</div>
								<div className="text-green-300 text-2xl font-bold mt-2">R$ {mockDashboardData.mtmTotal.toFixed(2)}</div>
								<div className="text-green-500/60 text-xs mt-1"># Mark-to-market atual</div>
							</div>

							<div
								className="border border-green-500/30 bg-black p-4 transition-all duration-150 ease-out"
								style={{
									transform: `scale(${dashboardCardsScale})`,
									transformOrigin: 'center center',
									opacity: dashboardCardsOpacity,
									filter: `blur(${dashboardCardsBlur}px)`
								}}
							>
								<div className="text-green-500 text-xs mb-1">drwxr-xr-x 1 lumos lumos</div>
								<div className="text-green-400 text-sm font-bold">./pnl_unrealized</div>
								<div className={`text-2xl font-bold mt-2 ${mockDashboardData.pl >= 0 ? 'text-green-300' : 'text-red-400'}`}>
									{mockDashboardData.pl >= 0 ? '+' : ''}R$ {mockDashboardData.pl.toFixed(2)}
								</div>
								<div className={`text-xs mt-1 ${mockDashboardData.pl >= 0 ? 'text-green-500/60' : 'text-red-400/60'}`}>
									# P&L: {mockDashboardData.pl >= 0 ? '+' : ''}{mockDashboardData.plPercent.toFixed(2)}%
								</div>
							</div>
						</div>

						<div
							className="border border-green-500/30 bg-black overflow-hidden font-mono transition-all duration-150 ease-out"
							style={{
								transform: `scale(${dashboardCardsScale})`,
								transformOrigin: 'center center',
								opacity: dashboardCardsOpacity,
								filter: `blur(${dashboardCardsBlur}px)`
							}}
						>
							<div className="px-4 py-2 border-b border-green-500/30 bg-green-400/5">
								<div className="flex items-center gap-2">
									<span className="text-green-400">{">"}</span>
									<span className="text-green-300">cat</span>
									<span className="text-green-400">./portfolio.txt</span>
									<span className="text-green-300 animate-pulse ml-2">|</span>
								</div>
							</div>
							<div className="overflow-x-auto">
								<table className="min-w-full text-sm">
									<thead className="bg-green-400/10">
										<tr className="text-green-500">
											<th className="px-3 py-2 text-left">TICKER</th>
											<th className="px-3 py-2 text-right">QTY</th>
											<th className="px-3 py-2 text-right">AVG_PRICE</th>
											<th className="px-3 py-2 text-right">CURR_PRICE</th>
											<th className="px-3 py-2 text-right">INVESTED</th>
											<th className="px-3 py-2 text-right">MTM</th>
											<th className="px-3 py-2 text-right">PNL</th>
										</tr>
									</thead>
									<tbody>
										{mockDashboardData.items.map((it, i) => {
											const itemPL = it.mtm - it.invested;
											const itemPLPercent = it.invested > 0 ? (itemPL / it.invested) * 100 : 0;
											return (
												<tr key={it.ticker} className={`${i % 2 === 0 ? 'bg-green-400/5' : 'bg-black'} hover:bg-green-400/10 transition-colors`}>
													<td className="px-3 py-2 text-green-300 font-bold">{it.ticker}</td>
													<td className="px-3 py-2 text-right text-green-400">{it.quantity.toFixed(0)}</td>
													<td className="px-3 py-2 text-right text-green-500">{it.avgPrice.toFixed(2)}</td>
													<td className="px-3 py-2 text-right text-green-300">{it.lastPrice.toFixed(2)}</td>
													<td className="px-3 py-2 text-right text-green-500">{it.invested.toFixed(2)}</td>
													<td className="px-3 py-2 text-right text-green-300">{it.mtm.toFixed(2)}</td>
													<td className={`px-3 py-2 text-right ${itemPL >= 0 ? 'text-green-300' : 'text-red-400'}`}>
														{itemPL >= 0 ? '+' : ''}{itemPL.toFixed(2)}
														<div className="text-xs opacity-70">
															({itemPL >= 0 ? '+' : ''}{itemPLPercent.toFixed(1)}%)
														</div>
													</td>
												</tr>
											);
										})}
									</tbody>
								</table>
							</div>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}