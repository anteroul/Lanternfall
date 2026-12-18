# Benchmark

One row per run of the **Benchmark** scene: a fixed 60-second flight through the valley (low along the river past
the bank lanterns, over the terraces, up the shrine's steps, then a wide view back over the valley), measured after
two seconds of settling. Runs come from `npm run bench` in the engine repository's `tests/` (headless Chromium, frame
rate limit and vsync off, 1920 × 1080) unless the notes say otherwise.

- **fps / 1% low / worst:** the average frame rate, the average of the slowest 1% of frames as a frame rate, and the
  slowest frame.
- **CPU / GPU:** the engine's CPU time per frame and the GPU time of all frame graph passes (timestamp queries), in ms.
- **Draws … triangles:** the renderer's counters (`RenderStats`), averaged over the flight's time (each frame weighs
  as long as it lasted). *Lights* are the lights drawn,
  *dropped* the lights in view past the cap; *casters* are shadow-map instances over all cascades.

| Date | Engine | GPU | Browser | Size | fps | 1% low | Worst (ms) | CPU (ms) | GPU (ms) | Draws | Instances | Culled | Lights | Dropped | Casters | Triangles | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-18 | 0.15.0 (4a94679) | AMD RX 6600 (rdna-2) | Chrome 155 | 1920x1080 | 141.5 | 33.3 | 33.2 | 6.69 | 6.35 | 46.9 | 2046 | 3435 | 99.6 | 161.5 | 279 | 53k | Baseline, before Phase 5. A second run: 139.6 / 33.5 / 40.4 ms, CPU 6.81, GPU 6.40. CPU: `render > prepare` 5.9 ms; GPU: `main` 5.4 ms |
| 2026-12-18 | 0.15.0 + clustered lighting (#33) | AMD RX 6600 (rdna-2) | Chrome 155 | 1920x1080 | 198.8 | 120.6 | 11.8 | 4.85 | 3.01 | 46.9 | 2045 | 3436 | 261.1 | 0 | 279 | 53k | Phase 5 step 1. A second run: 195.4 / 119.0 / 12.7 ms, CPU 4.93, GPU 3.10. GPU: `main` 1.36 ms, `light clustering` 0.08 ms |
| 2026-12-18 | 0.15.0 + clustered lighting + cached batches | AMD RX 6600 (rdna-2) | Chrome 155 | 1920x1080 | 376.8 | 166.7 | 10.0 | 2.48 | 1.77 | 46.9 | 2045 | 3436 | 261.1 | 0 | 280 | 53k | Phase 5 step 2, CPU half (slots, cached groups, world boxes). A second run: 364.2 / 162.2 / 10.7 ms, CPU 2.56, GPU 1.79. `cull + batch` 1.4 ms (was 3.9 on the same day's re-run of the row above: 190.8 fps, CPU 5.05). GPU times fall with the CPU's: the GPU clocks up |
| 2026-12-18 | 0.15.0 + Phase 5 so far + foliage | AMD RX 6600 (rdna-2) | Chrome 155 | 1920x1080 | 558.7 | 144.3 | 19.4 | 1.52 | 1.58 | 47.3 | 605 | 876 | 261.1 | 0 | 280 | 38k | The 4,000 grass prefab instances are one Foliage of 49,920 tufts, culled on the GPU (not in the counters). A second run: 548.4 / 147.5 / 12.7 ms, CPU 1.57, GPU 1.59. `cull + batch` 0.57 ms; foliage 0.04 ms CPU, 0.02 ms GPU culling |
| 2026-12-18 | 0.15.0 + Phase 5 so far + foliage wind, LOD, shadows, masks | AMD RX 6600 (rdna-2) | Chrome 155 | 1920x1080 | 539.9 | 143.7 | 19.1 | 1.60 | 1.58 | 47.3 | 605 | 876 | 261.1 | 0 | 280 | 38k | The grass sways. A second run: 542.9 / 145.3 / 19.2 ms. The read-back counts show about 121 tufts drawn a frame on average: the flight stays mostly above the grass's 110 m fade, so it measures the grass little |
| 2026-12-18 | 0.15.0 + Phase 5 so far + terrain | AMD RX 6600 (rdna-2) | Chrome 155 | 1920x1080 | 456.5 | 114.9 | 15.8 | 1.85 | 1.53 | 36.8 | 605 | 844 | 269.2 | 0 | 279 | 34k | The ground is one terrain (256 cells over 1,536 m, four splat layers) instead of 96 mesh chunks, and the flight gained a low pass through the grass, so the path's timing differs from the rows above. A second run: 446.3 / 115.3 / 20.9 ms, CPU 1.92, GPU 1.55. CPU `render > prepare` 1.17 ms (was 1.02): the terrain's chunk renderers and per-frame upkeep; 180 detail changes over the flight each regroup the draw list |
| 2026-12-18 | 0.15.0 + Phase 5 so far + terrain, level swaps | AMD RX 6600 (rdna-2) | Chrome 155 | 1920x1080 | 562.7 | 162.6 | 12.6 | 1.57 | 1.53 | 36.8 | 605 | 844 | 269.1 | 0 | 279 | 34k | A terrain chunk changing its level of detail no longer regroups the draw list (anteroul/messier-engine `terrain-lod-swap`). A second run: 497.5 / 132.3 / 13.7 ms, CPU 1.73, GPU 1.52. `render > prepare` 1.05–1.10 ms (was 1.17–1.23) |
| 2026-12-19 | 0.15.0 + Phase 5 so far + fog | AMD RX 6600 (rdna-2) | Chrome 155 | 1920x1080 | 470.8 | 116.3 | 16.7 | 1.83 | 1.56 | 36.8 | 605 | 844 | 269.2 | 0 | 279 | 34k | Night mist (fog, density 0.0025 with a height falloff). A second run: 454.7 / 115.7 / 19.2 ms, CPU 1.90, GPU 1.59. The same build without fog that session: 443–451 fps, CPU 1.91–1.93, GPU 1.54, so fog costs about 0.02–0.05 ms of GPU; the machine ran slower than for the row above |
