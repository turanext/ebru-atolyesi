// ============================================================================
// AUTHENTIC ANIMATED TRADITIONAL EBRU PRESETS / STARTERS
// Every preset runs 100% live through the real physics engine at 60 FPS!
// ============================================================================
import { TRAY_ASPECT } from './physics.js';

export class PresetChoreographer {
  constructor(engine) {
    this.engine = engine;
    this.queue = [];
    this.elapsed = 0;
    this.running = false;
    this.onComplete = null;
  }

  cancel() {
    this.queue.length = 0;
    this.running = false;
    this.onComplete = null;
  }

  step(dt) {
    if (!this.running || this.queue.length === 0) {
      this.running = false;
      return;
    }
    this.elapsed += dt;
    while (this.queue.length > 0 && this.queue[0].time <= this.elapsed) {
      const task = this.queue.shift();
      task.fn();
    }
    if (this.queue.length === 0) {
      this.running = false;
      if (this.onComplete) {
        const cb = this.onComplete;
        this.onComplete = null;
        cb();
      }
    }
  }

  _start(tasks, onComplete = null) {
    this.cancel();
    tasks.sort((a, b) => a.time - b.time);
    this.queue = tasks;
    this.elapsed = 0;
    this.running = true;
    this.onComplete = onComplete;
  }

  // Helper to schedule a smooth continuous stroke over [tStart, tEnd]
  _pushStroke(tasks, tStart, tEnd, steps, pathFn, applyFn) {
    let prev = pathFn(0);
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const t = tStart + u * (tEnd - tStart);
      const curr = pathFn(u);
      const p0 = prev;
      const p1 = curr;
      tasks.push({
        time: t,
        fn: () => applyFn(p0[0], p0[1], p1[0], p1[1], u),
      });
      prev = curr;
    }
  }

  // 1. BATTAL EBRU (Classic Authentic Ottoman Stone Marbling)
  runBattal(paletteColors, onComplete = null) {
    this.engine.saveSnapshot();
    this.engine.clear(false);
    const W = TRAY_ASPECT;
    const tasks = [];

    const c = (idx) => paletteColors[idx % paletteColors.length];
    // Multi-stage traditional Battal: broad base -> medium colors -> fine Serpme stone speckles
    const layers = [
      { pigment: c(2), count: 20, rMin: 0.12, rMax: 0.18, t0: 0.02, span: 0.36 }, // Deep Indigo base
      { pigment: c(4), count: 20, rMin: 0.085, rMax: 0.145, t0: 0.28, span: 0.36 }, // Iznik Turquoise
      { pigment: c(5), count: 22, rMin: 0.06, rMax: 0.105, t0: 0.54, span: 0.36 }, // Yellow Ochre
      { pigment: c(0), count: 22, rMin: 0.055, rMax: 0.095, t0: 0.80, span: 0.36 }, // Madder Rose
      { pigment: c(1), count: 18, rMin: 0.035, rMax: 0.070, t0: 1.04, span: 0.32 }, // Soft Rose
      { pigment: c(10), count: 26, rMin: 0.022, rMax: 0.055, t0: 1.24, span: 0.32 }, // Warm Ivory fine serpme
      { pigment: c(2), count: 16, rMin: 0.018, rMax: 0.042, t0: 1.44, span: 0.24 }, // Fine Indigo accents
    ];

    for (const layer of layers) {
      const cols = Math.ceil(Math.sqrt(layer.count * W));
      const rows = Math.ceil(layer.count / cols);
      for (let i = 0; i < layer.count; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = ((col + 0.1 + Math.random() * 0.8) / cols) * W;
        const y = ((row + 0.1 + Math.random() * 0.8) / rows);
        const r = layer.rMin + Math.random() * (layer.rMax - layer.rMin);
        const t = layer.t0 + (i / layer.count) * layer.span;

        tasks.push({
          time: t,
          fn: () => this.engine.addDrop(x, y, r, layer.pigment, { tau: 0.075, rippleStrength: 0.55 }),
        });
      }
    }

    this._start(tasks, onComplete);
  }

  // 2. TARAKLI / NONPAREIL EBRU (Battal -> Gelgit -> Fine Comb)
  runTarakli(paletteColors, onComplete = null) {
    this.engine.saveSnapshot();
    this.engine.clear(false);
    const W = TRAY_ASPECT;
    const tasks = [];
    const c = (idx) => paletteColors[idx % paletteColors.length];

    // Fast dense Battal drop foundation
    const baseColors = [c(2), c(4), c(5), c(0), c(1), c(10)];
    let t = 0.02;
    for (let layer = 0; layer < baseColors.length; layer++) {
      const pig = baseColors[layer];
      const count = layer < 2 ? 16 : 14;
      for (let i = 0; i < count; i++) {
        const x = 0.04 * W + Math.random() * 0.92 * W;
        const y = 0.04 + Math.random() * 0.92;
        const r = (layer < 2 ? 0.115 : 0.072) + Math.random() * 0.05;
        tasks.push({
          time: t,
          fn: () => this.engine.addDrop(x, y, r, pig, { tau: 0.055, rippleStrength: 0.4 }),
        });
        t += 0.009;
      }
    }

    // Gelgit: horizontal alternating broad stylus passes
    const gelgitStart = t + 0.22;
    const rows = 6;
    for (let r = 0; r < rows; r++) {
      const y = (r + 0.5) / rows;
      const forward = r % 2 === 0;
      const xStart = forward ? -0.06 : W + 0.06;
      const xEnd = forward ? W + 0.06 : -0.06;
      const s0 = gelgitStart + r * 0.11;
      this._pushStroke(
        tasks, s0, s0 + 0.10, 14,
        (u) => [xStart + (xEnd - xStart) * u, y],
        (x0, y0, x1, y1) => this.engine.applyStylusStroke(x0, y0, x1, y1, 0.078, { inertia: 0.14, ripple: false })
      );
    }

    // Nonpareil Tarak (Fine vertical comb swept horizontally across the whole tray!)
    const combStart = gelgitStart + rows * 0.11 + 0.16;
    const spacing = 0.060;
    this._pushStroke(
      tasks, combStart, combStart + 0.62, 32,
      (u) => [-0.10 + (W + 0.20) * u, 0.5],
      (x0, y0, x1, y1) => this.engine.applyCombStroke(x0, y0, x1, y1, spacing, 0, 1, 0, { inertia: 0.12, ripple: true })
    );

    // Classic second pass vertically all the way past the top wall (y: -0.10 -> 1.14)
    const comb2Start = combStart + 0.72;
    this._pushStroke(
      tasks, comb2Start, comb2Start + 0.58, 30,
      (u) => [W * 0.5, -0.10 + 1.24 * u],
      (x0, y0, x1, y1) => this.engine.applyCombStroke(x0, y0, x1, y1, 0.092, 1, 0, 0.044, { inertia: 0.14, ripple: true })
    );

    this._start(tasks, onComplete);
  }

  // 3. BÜLBÜL YUVASI (Nightingale's Nest — Spirals on Gelgit)
  runBulbulYuvasi(paletteColors, onComplete = null) {
    this.engine.saveSnapshot();
    this.engine.clear(false);
    const W = TRAY_ASPECT;
    const tasks = [];
    const c = (idx) => paletteColors[idx % paletteColors.length];

    const baseColors = [c(2), c(4), c(10), c(0), c(5), c(8)];
    let t = 0.02;
    for (let layer = 0; layer < baseColors.length; layer++) {
      const pig = baseColors[layer];
      const count = 12;
      for (let i = 0; i < count; i++) {
        const x = 0.08 * W + Math.random() * 0.84 * W;
        const y = 0.08 + Math.random() * 0.84;
        const r = 0.08 + Math.random() * 0.06;
        tasks.push({
          time: t,
          fn: () => this.engine.addDrop(x, y, r, pig, { tau: 0.06, rippleStrength: 0.4 }),
        });
        t += 0.015;
      }
    }

    // Fine comb base
    const combT = t + 0.32;
    this._pushStroke(
      tasks, combT, combT + 0.75, 32,
      (u) => [-0.08 + (W + 0.16) * u, 0.5],
      (x0, y0, x1, y1) => this.engine.applyCombStroke(x0, y0, x1, y1, 0.072, 0, 1, 0, { inertia: 0.15, ripple: false })
    );

    // 6 graceful swirling Bülbül Yuvası spirals (3x2 grid)
    const swirlStart = combT + 0.92;
    const centers = [
      [W * 0.24, 0.30, 1], [W * 0.50, 0.30, -1], [W * 0.76, 0.30, 1],
      [W * 0.24, 0.70, -1], [W * 0.50, 0.70, 1], [W * 0.76, 0.70, -1],
    ];

    centers.forEach(([cx, cy, dir], idx) => {
      const s0 = swirlStart + idx * 0.18;
      const steps = 18;
      const totalAngle = dir * Math.PI * 2.6;
      for (let k = 0; k < steps; k++) {
        tasks.push({
          time: s0 + (k / steps) * 0.38,
          fn: () => this.engine.applyVortex(cx, cy, 0.105, totalAngle / steps, k % 5 === 0),
        });
      }
    });

    this._start(tasks, onComplete);
  }

  // 4. OSMANLI LALESİ (Traditional Ottoman Ebru Tulip — upright on BOTH desktop & portrait mobile!)
  runLale(paletteColors, onComplete = null, isPortrait = false) {
    this.engine.saveSnapshot();
    this.engine.clear(false);
    const W = TRAY_ASPECT;
    const tasks = [];
    const c = (idx) => paletteColors[idx % paletteColors.length];

    // Map screen-upright (dx from center, sy 0=bottom..1=top) into tray coordinates
    const mapPt = (dx, sy) => (isPortrait ? [sy * W, 0.5 - dx] : [W * 0.5 + dx, sy]);

    const sky = c(3);       // Soft sky blue
    const sage = c(7);      // Soft sage
    const ivory = c(10);    // Warm ivory
    const green = c(6);     // Pine green (stem & leaves)
    const crimson = c(0);   // Deep madder rose (tulip outer petals)
    const pink = c(1);      // Soft rose pink (tulip mid)
    const ochre = c(5);     // Warm gold (tulip heart)

    // 1. Soft pastel Battal background (calm airy ground)
    const bgCols = [ivory, sky, ivory, sage, ivory];
    let t = 0.02;
    for (let layer = 0; layer < bgCols.length; layer++) {
      for (let i = 0; i < 10; i++) {
        const x = 0.08 * W + Math.random() * 0.84 * W;
        const y = 0.08 + Math.random() * 0.84;
        const r = 0.09 + Math.random() * 0.08;
        const pig = bgCols[layer];
        tasks.push({
          time: t,
          fn: () => this.engine.addDrop(x, y, r, pig, { tau: 0.06, rippleStrength: 0.3 }),
        });
        t += 0.015;
      }
    }

    // Gentle Gelgit softening sweep horizontally across screen
    const bgSweep = t + 0.25;
    this._pushStroke(
      tasks, bgSweep, bgSweep + 0.5, 22,
      (u) => (isPortrait ? [W * 0.5, 1.08 - 1.16 * u] : [-0.08 + (W + 0.16) * u, 0.5]),
      (x0, y0, x1, y1) => this.engine.applyCombStroke(
        x0, y0, x1, y1, 0.14,
        isPortrait ? 1 : 0, isPortrait ? 0 : 1, 0,
        { inertia: 0.15, ripple: false }
      )
    );

    // 2. Place Green Stem & Leaf Drops and sculpt gracefully!
    const stemT = bgSweep + 0.56;
    const [s1x, s1y] = mapPt(0, 0.34);
    const [s2x, s2y] = mapPt(-0.01, 0.22);
    tasks.push({
      time: stemT,
      fn: () => this.engine.addDrop(s1x, s1y, 0.075, green, { tau: 0.07, organicStrength: 0.30 }),
    });
    tasks.push({
      time: stemT + 0.18,
      fn: () => this.engine.addDrop(s2x, s2y, 0.068, green, { tau: 0.07, organicStrength: 0.30 }),
    });

    // Pull elegant curving stem down to the bottom of the tray
    this._pushStroke(
      tasks, stemT + 0.38, stemT + 0.68, 22,
      (u) => mapPt(-0.008 + Math.sin(u * Math.PI) * 0.022, 0.34 - u * 0.30),
      (x0, y0, x1, y1) => this.engine.applyStylusStroke(x0, y0, x1, y1, 0.032, { inertia: 0.10 })
    );

    // Pull left sweeping Ottoman tulip leaf upward from lower stem
    this._pushStroke(
      tasks, stemT + 0.72, stemT + 1.02, 22,
      (u) => mapPt(-0.02 - u * 0.20, 0.21 + Math.pow(u, 0.85) * 0.36),
      (x0, y0, x1, y1) => this.engine.applyStylusStroke(x0, y0, x1, y1, 0.036, { inertia: 0.10 })
    );

    // Pull right sweeping Ottoman tulip leaf upward from lower stem
    this._pushStroke(
      tasks, stemT + 1.06, stemT + 1.36, 22,
      (u) => mapPt(0.02 + u * 0.19, 0.20 + Math.pow(u, 0.85) * 0.33),
      (x0, y0, x1, y1) => this.engine.applyStylusStroke(x0, y0, x1, y1, 0.036, { inertia: 0.10 })
    );

    // 3. Place Concentric Tulip Bud Drops above the calyx (Crimson -> Rose -> Ivory -> Ochre)
    const budY = 0.56;
    const budT = stemT + 1.46;
    const [b1x, b1y] = mapPt(0, budY);
    const [b2x, b2y] = mapPt(0, budY + 0.01);
    const [b3x, b3y] = mapPt(0, budY + 0.015);
    tasks.push({
      time: budT,
      fn: () => this.engine.addDrop(b1x, b1y, 0.145, crimson, { tau: 0.08, organicStrength: 0.25 }),
    });
    tasks.push({
      time: budT + 0.28,
      fn: () => this.engine.addDrop(b2x, b2y, 0.095, pink, { tau: 0.075, organicStrength: 0.25 }),
    });
    tasks.push({
      time: budT + 0.54,
      fn: () => this.engine.addDrop(b3x, b3y, 0.055, ivory, { tau: 0.07, organicStrength: 0.2 }),
    });
    tasks.push({
      time: budT + 0.78,
      fn: () => this.engine.addDrop(b3x, b3y, 0.028, ochre, { tau: 0.065, organicStrength: 0.2 }),
    });

    // 4. Sculpt the classic 3-pointed Ottoman Tulip Crown with fine Biz strokes!
    const sculptT = budT + 1.15;

    // Pull center tulip tip gracefully upward
    this._pushStroke(
      tasks, sculptT, sculptT + 0.34, 22,
      (u) => mapPt(0, budY - 0.03 + u * 0.31),
      (x0, y0, x1, y1) => this.engine.applyStylusStroke(x0, y0, x1, y1, 0.034, { inertia: 0.14 })
    );

    // Pull left flared petal tip
    this._pushStroke(
      tasks, sculptT + 0.38, sculptT + 0.70, 22,
      (u) => mapPt(-0.045 - u * 0.115, budY - 0.01 + u * 0.26),
      (x0, y0, x1, y1) => this.engine.applyStylusStroke(x0, y0, x1, y1, 0.030, { inertia: 0.14 })
    );

    // Pull right flared petal tip
    this._pushStroke(
      tasks, sculptT + 0.74, sculptT + 1.06, 22,
      (u) => mapPt(0.045 + u * 0.115, budY - 0.01 + u * 0.26),
      (x0, y0, x1, y1) => this.engine.applyStylusStroke(x0, y0, x1, y1, 0.030, { inertia: 0.14 })
    );

    // Delicate inner vein accents from tulip base toward petal tips
    this._pushStroke(
      tasks, sculptT + 1.12, sculptT + 1.36, 16,
      (u) => mapPt(-0.018 - u * 0.048, budY - 0.08 + u * 0.27),
      (x0, y0, x1, y1) => this.engine.applyStylusStroke(x0, y0, x1, y1, 0.015, { inertia: 0.08 })
    );
    this._pushStroke(
      tasks, sculptT + 1.40, sculptT + 1.64, 16,
      (u) => mapPt(0.018 + u * 0.048, budY - 0.08 + u * 0.27),
      (x0, y0, x1, y1) => this.engine.applyStylusStroke(x0, y0, x1, y1, 0.015, { inertia: 0.08 })
    );

    this._start(tasks, onComplete);
  }
}
