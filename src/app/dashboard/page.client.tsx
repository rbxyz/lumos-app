"use client";

import { useEffect, useRef, useState } from "react";
import { AssetQuickActions, RealTimePriceManager } from "~/app/_components/AssetQuickActions";

interface DashboardData {
	investedTotal: number;
	mtmTotal: number;
	pl: number;
	plPercent: number;
	items: Array<{
		ticker: string;
		quantity: number;
		avgPrice: number;
		lastPrice: number;
		invested: number;
		mtm: number;
	}>;
}

interface DashboardPageProps {
	data: DashboardData;
}

export default function DashboardPage({ data }: DashboardPageProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [cardScale, setCardScale] = useState(0.8); // Start slightly scaled down
	const [cardOpacity, setCardOpacity] = useState(0); // Start transparent
	const [cardBlur, setCardBlur] = useState(2); // Start with slight blur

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
		const pointCount = 96;
		const radius = 150;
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
			const distance = 600;
			const focalLength = 300;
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
		let revealProgress = 0; // For gradual card reveal
		let fadeProgress = 0; // For fade-in effect
		let revealDelay = 0; // Delay before starting card reveal
		const scale = 1; // Canvas stays at normal size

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

			time += 0.008;

			// Small delay before starting card reveal (let canvas establish first)
			if (revealDelay < 60) { // ~0.5 seconds at 120fps
				revealDelay++;
				return;
			}

			// Handle gradual reveal animation for cards (scale + opacity)
			if (revealProgress < 1) {
				revealProgress += 0.003; // Slower reveal
				const easeProgress = 1 - Math.pow(1 - revealProgress, 4); // Even smoother easing

				// Cards start slightly scaled down and gradually reach normal size
				const newCardScale = 0.8 + (0.2 * easeProgress);
				setCardScale(newCardScale);
			}

			// Handle fade-in animation with slight delay after scale starts
			if (revealProgress > 0.1 && fadeProgress < 1) {
				fadeProgress += 0.004; // Slower fade
				const easeFadeProgress = 1 - Math.pow(1 - fadeProgress, 3); // Ease out cubic
				const newCardOpacity = easeFadeProgress * 0.95; // Almost fully opaque for better readability
				setCardOpacity(newCardOpacity);

				// Reduce blur as opacity increases
				const newCardBlur = 2 * (1 - easeFadeProgress);
				setCardBlur(newCardBlur);
			}

			// Save context for scaling
			ctx.save();
			ctx.translate(centerX, centerY);
			ctx.scale(scale, scale);
			ctx.translate(-centerX, -centerY);

			// Sort points by depth for proper 3D rendering
			const rotatedPoints = points.map(point => {
				let rotated = rotateX(point, time * 0.15);
				rotated = rotateY(rotated, time * 0.1);
				rotated = rotateZ(rotated, time * 0.05);
				return rotated;
			});

			const projectedPoints = rotatedPoints.map(point => project3D(point, centerX, centerY));

			// Sort by depth (draw farthest first)
			const sortedIndices = projectedPoints
				.map((point, index) => ({ index, depth: point?.depth || 0 }))
				.sort((a, b) => b.depth - a.depth);

			// Draw connecting lines with depth-based opacity
			ctx.lineWidth = 1.8;

			// Connect nearby points in 3D space
			const connectionDistance = 60;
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
						const opacity = 0.15 + (avgDepth + 300) / 600 * 0.5;
						const brightness = 0.4 + avgDepth / 400 * 0.4;
						const connectionStrength = 1 - (distance3D / connectionDistance);

						ctx.strokeStyle = `rgba(${Math.floor(34 * brightness)}, ${Math.floor(197 * brightness)}, ${Math.floor(94 * brightness)}, ${opacity * connectionStrength * 0.6})`;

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
				const pulse = 0.5 + 0.5 * Math.sin(time * 1.5 + index * 0.2);
				const pointSize = (4 + pulse * 5) * point.scale;

				// Draw point with lighting
				const r = Math.floor(34 * lightingIntensity);
				const g = Math.floor(197 * lightingIntensity);
				const b = Math.floor(94 * lightingIntensity);

				ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${point.scale * 0.8})`;
				ctx.beginPath();
				ctx.arc(point.x, point.y, pointSize, 0, Math.PI * 2);
				ctx.fill();

				// Add glow effect for brighter points
				if (lightingIntensity > 0.6) {
					ctx.shadowColor = `rgba(${r}, ${g}, ${b}, 0.5)`;
					ctx.shadowBlur = 6 * point.scale;
					ctx.beginPath();
					ctx.arc(point.x, point.y, pointSize + 1.5, 0, Math.PI * 2);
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
	}, []);

	// Dashboard content component
	const DashboardContent = () => {
		return (
			<div className="relative z-10">
				<div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
					<div
						className="flex items-center gap-3 border border-green-500/30 bg-green-400/5 p-4 rounded font-mono transition-all duration-150 ease-out"
						style={{
							transform: `scale(${cardScale})`,
							transformOrigin: 'center center',
							opacity: cardOpacity,
							filter: `blur(${cardBlur}px)`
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
							transform: `scale(${cardScale})`,
							transformOrigin: 'center center',
							opacity: cardOpacity,
							filter: `blur(${cardBlur}px)`
						}}
					>
						<AssetQuickActions />
					</div>

					<div
						className="transition-all duration-150 ease-out"
						style={{
							transform: `scale(${cardScale})`,
							transformOrigin: 'center center',
							opacity: cardOpacity,
							filter: `blur(${cardBlur}px)`
						}}
					>
						<RealTimePriceManager />
					</div>

					<div className="grid grid-cols-1 gap-4 md:grid-cols-3 font-mono">
						<div
							className="border border-green-500/30 bg-black p-4 transition-all duration-150 ease-out"
							style={{
								transform: `scale(${cardScale})`,
								transformOrigin: 'center center',
								opacity: cardOpacity,
								filter: `blur(${cardBlur}px)`
							}}
						>
							<div className="text-green-500 text-xs mb-1">drwxr-xr-x 1 lumos lumos</div>
							<div className="text-green-400 text-sm font-bold">./invested_total</div>
							<div className="text-green-300 text-2xl font-bold mt-2">R$ {data.investedTotal.toFixed(2)}</div>
							<div className="text-green-500/60 text-xs mt-1"># Total investido na carteira</div>
						</div>

						<div
							className="border border-green-500/30 bg-black p-4 transition-all duration-150 ease-out"
							style={{
								transform: `scale(${cardScale})`,
								transformOrigin: 'center center',
								opacity: cardOpacity,
								filter: `blur(${cardBlur}px)`
							}}
						>
							<div className="text-green-500 text-xs mb-1">drwxr-xr-x 1 lumos lumos</div>
							<div className="text-green-400 text-sm font-bold">./mtm_total</div>
							<div className="text-green-300 text-2xl font-bold mt-2">R$ {data.mtmTotal.toFixed(2)}</div>
							<div className="text-green-500/60 text-xs mt-1"># Mark-to-market atual</div>
						</div>

						<div
							className="border border-green-500/30 bg-black p-4 transition-all duration-150 ease-out"
							style={{
								transform: `scale(${cardScale})`,
								transformOrigin: 'center center',
								opacity: cardOpacity,
								filter: `blur(${cardBlur}px)`
							}}
						>
							<div className="text-green-500 text-xs mb-1">drwxr-xr-x 1 lumos lumos</div>
							<div className="text-green-400 text-sm font-bold">./pnl_unrealized</div>
							<div className={`text-2xl font-bold mt-2 ${data.pl >= 0 ? 'text-green-300' : 'text-red-400'}`}>
								{data.pl >= 0 ? '+' : ''}R$ {data.pl.toFixed(2)}
							</div>
							<div className={`text-xs mt-1 ${data.pl >= 0 ? 'text-green-500/60' : 'text-red-400/60'}`}>
								# P&L: {data.pl >= 0 ? '+' : ''}{data.plPercent.toFixed(2)}%
							</div>
						</div>
					</div>

					<div
						className="border border-green-500/30 bg-black overflow-hidden font-mono transition-all duration-150 ease-out"
						style={{
							transform: `scale(${cardScale})`,
							transformOrigin: 'center center',
							opacity: cardOpacity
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
									{data.items.map((it, i) => {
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
		);
	};

	return (
		<main className="relative min-h-screen bg-black overflow-hidden">
			<canvas
				ref={canvasRef}
				className="absolute inset-0 w-full h-full"
			/>
			<DashboardContent />
		</main>
	);
}
