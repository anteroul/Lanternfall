# Friction log

What the engine made hard or impossible while building Lanternfall: what was needed, the workaround, what it cost, and
which roadmap item would remove it. It's the list that orders Phase 5.

## Greybox

- **More lanterns than lights.** 640 lanterns are point lights; the renderer draws at most 128 per frame, the most
  relevant in view. In the benchmark about 160 lanterns in view go dark every frame (the `Dropped` column): far ones
  first, so the terraces seen from the shrine are mostly paper shades without light. Every lit pixel also loops over
  all 128. *No workaround.* → Phase 5, clustered forward lighting.
  **Fixed** by clustered lighting (Phase 5 step 1): up to 4,096 lights, every lantern in view lights, and each pixel
  only works through the lights that reach it.
- **Spiky frames.** The average was well over 100 fps but the slowest 1% of frames ran at about 33 fps (now 120 fps
  with clustered lighting, so most of it was the light loop). Not yet traced:
  candidates are the CPU's `render > prepare` (6 ms on average, the bulk of the frame's CPU time) and the local shadow
  maps being reassigned as the nearest shadow-casting lanterns change. → Measure in the profiler; Phase 5's GPU-driven
  culling removes most of `prepare`.
- **No terrain.** The ground is 96 mesh chunks generated into the kit from a heightfield (`src/lanternfall/valley.ts`),
  and the builder samples the same heightfield to stand things on it; there's no collider, LOD or editing. → Phase 5,
  terrain.
  **Fixed** by Terrain: the ground is a `.terrain` asset (heights and four painted layers) with a collider, chunked
  detail levels, and sculpting and painting in the editor; the kit shrank from 1.26 MB to 2 KB.
- **Grass as objects.** 4,000 tufts are prefab instances, each a `MeshRenderer` the CPU culls and batches every
  frame, and a few hundred bytes of the scene file each. → Phase 5, GPU-driven culling, then foliage.
  **Fixed** by Foliage: the grass is one component scattering about 50,000 tufts over the ground, culled on the GPU.
  Wind and painting where it grows have since arrived, and the benchmark flight has a low pass through the grass.
- **A night with no moonlight to speak of.** The gradient sky lights the valley too little to read its shape, and
  there's no fog to give distance. → Proposed: fog, HDR skies.
  **Fixed** by fog and HDR skies: night mist lies in the valley, so far slopes read as far and the shrine ridge stands
  out of it, and the sky is an `.hdr` panorama whose moon, far brighter than white, glows over the ridge and lights its
  rim.
