// Device benchmark: open the game with ?bench=1 (add &mode=sandbox), press Play, and after a few seconds it runs three
// scenes of 8 s each and shows frame rate, 95th-percentile frame time, draw calls and triangles. Results are also in
// window.__bench and logged as "BENCH {json}". Use it on a real phone and a low-end laptop and record the numbers in docs/PERFORMANCE.md.

export interface BenchRow { scene: string; fps: number; p95ms: number; worstMs: number; calls: number; tris: number; quality: string }
interface Hooks {
  cost: { calls: number; tris: number };
  quality: () => string;
  scenes: { name: string; setup: () => void }[];
  done: (rows: BenchRow[]) => void;
}

export async function runBench(h: Hooks, secondsPerScene = 8): Promise<BenchRow[]> {
  const rows: BenchRow[] = [];
  for (const sc of h.scenes) {
    sc.setup();
    await new Promise((r) => setTimeout(r, 1500));                 // let spawns and streaming settle
    const ms: number[] = [];
    let last = performance.now(), calls = 0, tris = 0, n = 0;
    await new Promise<void>((res) => {
      const t0 = last;
      const tick = (now: number) => {
        ms.push(now - last); last = now;
        calls += h.cost.calls; tris += h.cost.tris; n++;
        if (now - t0 < secondsPerScene * 1000) requestAnimationFrame(tick); else res();
      };
      requestAnimationFrame(tick);
    });
    ms.shift();
    const sorted = [...ms].sort((a, b) => a - b), avg = ms.reduce((a, b) => a + b, 0) / ms.length;
    rows.push({ scene: sc.name, fps: Math.round(1000 / avg), p95ms: Math.round(sorted[Math.floor(sorted.length * 0.95)] ?? 0), worstMs: Math.round(sorted[sorted.length - 1] ?? 0), calls: Math.round(calls / n), tris: Math.round(tris / n), quality: h.quality() });
  }
  (window as unknown as { __bench: BenchRow[] }).__bench = rows;
  console.log('BENCH ' + JSON.stringify({ ua: navigator.userAgent, w: innerWidth, h: innerHeight, dpr: devicePixelRatio, rows }));
  h.done(rows);
  return rows;
}
