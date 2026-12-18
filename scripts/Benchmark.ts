import { Script, Text2D, profiler, sceneManager, type Vec3 } from 'messier';

/** [camera position, look target] pairs the flight passes through at even times. */
const PATH: [Vec3, Vec3][] = [[[-660,10.2,12.21],[-560,-1,-13.24]],[[-520,8.03,-48.95],[-420,-1,-22.56]],[[-380,8,-42.24],[-280,-1,-40.31]],[[-250,6.09,-80.7],[-140,3.36,-97.85]],[[-215,3.9,-105.4],[-120,2.06,-100.55]],[[-180,3.8,-119.02],[-90,2.3,-115.32]],[[-150,34.06,-210.47],[-60,72.97,-276.92]],[[-20,117.03,-292.17],[0,12.74,78.51]],[[10,42.12,-96.86],[0,59.12,158.51]],[[12,14.55,84.01],[0,118.45,218.51]],[[14,167.33,260],[0,302.17,400]],[[14,247.43,320],[0,304,420]],[[16,297.34,370],[-20,303.88,450]],[[30,313.73,430],[-40,301.53,460]],[[60,388.96,440],[-60,-3,-16.92]],[[0,500,460],[-150,3.04,-160.47]]];

/** What a benchmark run measured. Frame times are milliseconds between frames. */
interface BenchmarkResult {
  seconds: number;
  frames: number;
  avgMs: number;
  avgFps: number;
  /** The average of the slowest 1% of frames, as frames per second. */
  low1Fps: number;
  worstMs: number;
  /** The engine's CPU time per frame (its top-level profiler sections together). */
  cpuMs: number;
  /** GPU time per frame (all passes), where the device can time passes; -1 otherwise. */
  gpuMs: number;
  /** Average milliseconds per frame of each CPU section (its path: 'render > prepare > cull + batch') and GPU pass. */
  sections: Record<string, number>;
  passes: Record<string, number>;
}

/** Where a page running the benchmark (tests/benchmark/run.mjs) watches it: its state, and the result at the end. */
interface BenchmarkStatus {
  state: 'loading' | 'settling' | 'running' | 'done' | 'failed';
  result?: BenchmarkResult;
}

const catmullRom = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

function along(path: Vec3[], u: number): Vec3 {
  const n = path.length - 1;
  const f = Math.min(n - 1e-6, Math.max(0, u * n));
  const i = Math.floor(f), t = f - i;
  const at = (k: number) => path[Math.min(n, Math.max(0, k))];
  const out: Vec3 = [0, 0, 0];
  for (let c = 0; c < 3; c++) out[c] = catmullRom(at(i - 1)[c], at(i)[c], at(i + 1)[c], at(i + 2)[c], t);
  return out;
}

/**
 * Lanternfall's benchmark: loads the Valley scene into this one, waits for it to settle, then flies the camera along a
 * fixed path for `duration` seconds while the profiler records every frame. At the end it shows the numbers and
 * logs them as JSON (a line starting with "[benchmark]").
 */
export default class Benchmark extends Script {
  /** Seconds of flight. */
  duration = 60;
  /** Seconds to wait once the valley is in, before measuring (pipelines, uploads, the first shadow maps). */
  settle = 2;
  private _clock = 0;
  private status: BenchmarkStatus = { state: 'loading' };
  private frameMs: number[] = [];
  private cpuMs = 0;
  private gpuMs = 0;
  private gpuFrames = 0;
  private sections = new Map<string, number>();
  private passes = new Map<string, number>();
  private label: Text2D | null = null;

  async start(): Promise<void> {
    (globalThis as { messierBenchmark?: BenchmarkStatus }).messierBenchmark = this.status;
    this.label = this.scene.findByName('Benchmark Status')?.getComponent(Text2D) ?? null;
    this.show('Loading the valley…');
    this.fly(0);
    if (!this.scene.findByName('Lanterns') && !(await sceneManager.loadAdditive('Valley'))) {
      this.status.state = 'failed';
      this.show('The Valley scene did not load: play the Benchmark from a build, or from the editor with both scenes in the build.');
      return;
    }
    // The Valley's own hint is for its free camera.
    this.scene.findByName('Controls')?.setActive(false);
    profiler.enabled = true;
    this.status.state = 'settling';
  }

  update(dt: number): void {
    const state = this.status.state;
    if (state === 'settling') {
      this._clock += dt;
      this.show('Settling…');
      if (this._clock >= this.settle) {
        this._clock = 0;
        this.status.state = 'running';
      }
    } else if (state === 'running') {
      this.record();
      this._clock += dt;
      this.show('Benchmark ' + Math.min(this.duration, this._clock).toFixed(0) + ' / ' + this.duration + ' s');
      if (this._clock >= this.duration) this.finish();
    }
  }

  lateUpdate(): void {
    this.fly(this.status.state === 'running' ? this._clock / this.duration : this.status.state === 'done' ? 1 : 0);
  }

  private fly(u: number): void {
    this.transform.position = along(PATH.map((k) => k[0]), u);
    this.transform.lookAt(along(PATH.map((k) => k[1]), u));
  }

  /** Adds the profiler's last finished frame. */
  private record(): void {
    this.frameMs.push(profiler.frameMs);
    this.cpuMs += profiler.cpuMs;
    const parents: string[] = [];
    for (const s of profiler.sections) {
      parents[s.depth] = s.name;
      const key = parents.slice(0, s.depth + 1).join(' > ');
      this.sections.set(key, (this.sections.get(key) ?? 0) + s.ms);
    }
    if (profiler.gpuSupported && profiler.gpu.length) {
      this.gpuMs += profiler.gpuMs;
      this.gpuFrames++;
      for (const p of profiler.gpu) this.passes.set(p.name, (this.passes.get(p.name) ?? 0) + p.ms);
    }
  }

  private finish(): void {
    profiler.enabled = false;
    const frames = this.frameMs.length || 1;
    const sorted = [...this.frameMs].sort((a, b) => b - a);
    const slowest = sorted.slice(0, Math.max(1, Math.round(frames / 100)));
    const avgMs = this.frameMs.reduce((a, b) => a + b, 0) / frames;
    const low1Ms = slowest.reduce((a, b) => a + b, 0) / slowest.length;
    const round = (v: number) => Math.round(v * 100) / 100;
    const per = (m: Map<string, number>, n: number) => Object.fromEntries([...m].map(([k, v]) => [k, round(v / Math.max(1, n))]));
    const result: BenchmarkResult = {
      seconds: round(this._clock),
      frames: this.frameMs.length,
      avgMs: round(avgMs),
      avgFps: round(1000 / avgMs),
      low1Fps: round(1000 / low1Ms),
      worstMs: round(sorted[0] ?? 0),
      cpuMs: round(this.cpuMs / frames),
      gpuMs: this.gpuFrames ? round(this.gpuMs / this.gpuFrames) : -1,
      sections: per(this.sections, frames),
      passes: per(this.passes, this.gpuFrames),
    };
    this.status.result = result;
    this.status.state = 'done';
    console.log('[benchmark] ' + JSON.stringify(result));
    this.show(
      'Average ' + result.avgFps.toFixed(1) + ' fps (' + result.avgMs.toFixed(2) + ' ms)   1% low ' + result.low1Fps.toFixed(1) +
        ' fps   worst ' + result.worstMs.toFixed(1) + ' ms\nCPU ' + result.cpuMs.toFixed(2) + ' ms   GPU ' +
        (result.gpuMs < 0 ? 'not timed' : result.gpuMs.toFixed(2) + ' ms'),
    );
  }

  private show(text: string): void {
    if (this.label) this.label.text = text;
  }
}
