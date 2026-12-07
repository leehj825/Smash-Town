# Performance measurement

## What exists
- **Perf box** (Settings > Accessibility > Performance box): fps averaged over 0.5 s, worst frame, triangles and draw calls of the whole frame (all passes: shadows, main, bloom).
- **Draw-call budget test**: `tests/perf.cjs` (headless; calls and triangles transfer to real devices, frame rate does not).
- **Device benchmark** (`src/bench.ts`): open `https://<site>/?mode=sandbox&bench=1`, press Play and leave it alone. After 5 s it runs three 8-second scenes (calm day, night storm, 5 stars with chaos) at the current quality and prints a table. The raw result is in `window.__bench` and logged as `BENCH {json}` (remote-inspect with `chrome://inspect` on Android).

## How to record a device
1. Set the quality you want to test (Settings > Quality; auto-lowering on phones is part of what is measured).
2. Run the benchmark twice (the first run warms shader caches); write down the second.
3. Add a row below: device, browser, quality, then fps / p95 ms per scene.

## Results
| Device | Browser | Quality | Calm day | Night storm | 5 stars | Calls (calm) | Notes |
|---|---|---|---|---|---|---|---|
| Headless Chromium, SwiftShader (CPU rendering), 800x450 | Chromium 158 | High | 4 fps | 4 fps | 3 fps | 320 | Not a real GPU: only the call and triangle counts are meaningful (about 1.5M triangles per frame summed over passes) |
| _real phone_ | | | | | | | **not measured yet** |
| _low-end laptop_ | | | | | | | **not measured yet** |

Targets (suggested): phone 30 fps at Medium with p95 under 50 ms; laptop 60 fps at High.
