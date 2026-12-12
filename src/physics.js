// ============================================================================
// EXACT INCOMPRESSIBLE LAGRANGIAN EBRU FLUID PHYSICS ENGINE
// Based on area-preserving 2D Stokes / Lu-Jaffer marbling diffeomorphisms:
//   - Exact area-conserving organic radial drop bloom (det J === 1)
//   - Two-scale divergence-free streamfunction stylus (Biz) with RK2 + viscous coasting
//   - O(1)-per-vertex periodic multi-tooth comb (Tarak) streamfunction
//   - Exact area-preserving Lamb-Oseen vortex (Bülbül Yuvası)
//   - Adaptive 4-point Dyn-Levin-Gregory curve subdivision & collinear decimation
//   - Full undo/redo snapshot history
// ============================================================================

export const TRAY_ASPECT = 1.42; // Classic ~50 x 35 cm traditional Ebru tray proportions

const BASE_DROP_VERTS = 76;
const MAX_VERTS_PER_DROP = 4400;
const SOFT_TOTAL_VERT_BUDGET = 150000;
const HARD_TOTAL_VERT_BUDGET = 260000;
const MAX_UNDO_STEPS = 25;

let nextDropId = 1;

export class PigmentDrop {
  constructor(cx, cy, r0, pigment, harmonics, seed) {
    this.id = nextDropId++;
    this.rgb = pigment.rgb;
    this.opacity = pigment.opacity ?? 0.96;
    this.grain = pigment.grain ?? 0.022;
    this.seed = seed;

    // Initial vertex ring with organic multi-harmonic contour
    const count = BASE_DROP_VERTS;
    this.count = count;
    this.verts = new Float32Array(count * 2);

    const { a2, c2, s2, a3, c3, s3 } = harmonics;
    for (let i = 0; i < count; i++) {
      const theta = (i / count) * Math.PI * 2;
      const ux = Math.cos(theta);
      const uy = Math.sin(theta);
      // Algebraic cos(2t), sin(2t), cos(3t), sin(3t)
      const cos2 = ux * ux - uy * uy;
      const sin2 = 2 * ux * uy;
      const cos3 = ux * (4 * ux * ux - 3);
      const sin3 = uy * (3 - 4 * uy * uy);
      const f = 1.0 + a2 * (cos2 * c2 + sin2 * s2) + a3 * (cos3 * c3 + sin3 * s3);
      const rad = r0 * f;
      this.verts[i * 2] = cx + ux * rad;
      this.verts[i * 2 + 1] = cy + uy * rad;
    }

    this.minX = cx - r0 * 1.15;
    this.maxX = cx + r0 * 1.15;
    this.minY = cy - r0 * 1.15;
    this.maxY = cy + r0 * 1.15;
  }

  updateBounds() {
    const v = this.verts;
    const n = this.count;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = v[i * 2];
      const y = v[i * 2 + 1];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    this.minX = minX;
    this.maxX = maxX;
    this.minY = minY;
    this.maxY = maxY;
  }

  clone() {
    const copy = Object.create(PigmentDrop.prototype);
    copy.id = this.id;
    copy.rgb = this.rgb;
    copy.opacity = this.opacity;
    copy.grain = this.grain;
    copy.seed = this.seed;
    copy.count = this.count;
    copy.verts = this.verts.slice(0, this.count * 2);
    copy.minX = this.minX;
    copy.maxX = this.maxX;
    copy.minY = this.minY;
    copy.maxY = this.maxY;
    return copy;
  }
}

export class EbruEngine {
  constructor(onRipple = null, options = {}) {
    this.aspect = TRAY_ASPECT;
    this.isMobile = Boolean(options.isMobile);
    this.maxVertsPerDrop = this.isMobile ? 3200 : MAX_VERTS_PER_DROP;
    this.softVertBudget = this.isMobile ? 95000 : SOFT_TOTAL_VERT_BUDGET;
    this.hardVertBudget = this.isMobile ? 165000 : HARD_TOTAL_VERT_BUDGET;

    this.drops = [];
    this.activeBlooms = [];     // Smooth real-time drop expansions
    this.activeImpulses = [];   // Smooth viscous coasting impulses after stylus/comb motion
    this.totalVertices = 0;
    this.dirty = true;
    this.onRipple = onRipple;

    // Undo / Redo history
    this.undoStack = [];
    this.redoStack = [];

    // Scratch buffer for adaptive subdivision (avoids GC churn)
    this._scratchVerts = new Float32Array(this.maxVertsPerDrop * 2 * 2);
    this._subdivTick = 0;
  }

  // --------------------------------------------------------------------------
  // UNDO / REDO SNAPSHOTS
  // --------------------------------------------------------------------------
  saveSnapshot() {
    // Finish any tiny residual blooms before snapshot? No — snapshot current state cleanly
    // so even rapid sprinkles can be undone cleanly!
    const snap = this.drops.map((d) => d.clone());
    this.undoStack.push(snap);
    if (this.undoStack.length > MAX_UNDO_STEPS) {
      this.undoStack.shift();
    }
    this.redoStack.length = 0;
  }

  canUndo() { return this.undoStack.length > 0; }
  canRedo() { return this.redoStack.length > 0; }

  undo() {
    if (this.undoStack.length === 0) return false;
    this.redoStack.push(this.drops.map((d) => d.clone()));
    this.drops = this.undoStack.pop();
    this.activeBlooms.length = 0;
    this.activeImpulses.length = 0;
    this._recountVertices();
    this.dirty = true;
    return true;
  }

  redo() {
    if (this.redoStack.length === 0) return false;
    this.undoStack.push(this.drops.map((d) => d.clone()));
    this.drops = this.redoStack.pop();
    this.activeBlooms.length = 0;
    this.activeImpulses.length = 0;
    this._recountVertices();
    this.dirty = true;
    return true;
  }

  clear(recordUndo = true) {
    if (recordUndo && this.drops.length > 0) {
      this.saveSnapshot();
    }
    this.drops.length = 0;
    this.activeBlooms.length = 0;
    this.activeImpulses.length = 0;
    this.totalVertices = 0;
    this.dirty = true;
  }

  _recountVertices() {
    let total = 0;
    for (let i = 0; i < this.drops.length; i++) total += this.drops[i].count;
    this.totalVertices = total;
  }

  _getAdaptiveSegLen() {
    const scale = this.isMobile ? 0.65 : 1.0;
    if (this.totalVertices < 60000 * scale) return this.isMobile ? 0.0062 : 0.0052;
    if (this.totalVertices < 110000 * scale) return this.isMobile ? 0.0085 : 0.0072;
    if (this.totalVertices < this.softVertBudget) return 0.011;
    if (this.totalVertices < this.hardVertBudget * 0.82) return 0.016;
    return 0.025;
  }

  // --------------------------------------------------------------------------
  // 1. DROP INJECTION (DAMLA / SERPME) — Exact Area-Preserving Organic Bloom
  // --------------------------------------------------------------------------
  addDrop(cx, cy, targetRadius, pigment, options = {}) {
    const {
      animate = true,
      organicStrength = 1.0,
      tau = 0.095,
      rippleStrength = 1.0,
    } = options;

    // Slight organic harmonic perturbation (still 100% area-preserving!)
    const p2 = Math.random() * Math.PI * 2;
    const p3 = Math.random() * Math.PI * 2;
    const harmonics = {
      a2: (0.014 + Math.random() * 0.022) * organicStrength,
      c2: Math.cos(p2),
      s2: Math.sin(p2),
      a3: (0.008 + Math.random() * 0.016) * organicStrength,
      c3: Math.cos(p3),
      s3: Math.sin(p3),
    };

    const seed = Math.random() * 1000.0;
    const r0 = animate ? Math.min(0.004, targetRadius * 0.12) : targetRadius;

    // Push existing drops out for initial r0 (or full targetRadius if non-animated)
    if (this.drops.length > 0) {
      this._applyRadialPush(cx, cy, r0 * r0, harmonics, targetRadius);
    }

    const drop = new PigmentDrop(cx, cy, r0, pigment, harmonics, seed);
    this.drops.push(drop);
    this.totalVertices += drop.count;
    this.dirty = true;

    if (this.onRipple && rippleStrength > 0) {
      this.onRipple(cx, cy, Math.min(1.0, targetRadius * 8.5) * rippleStrength, Math.max(0.02, targetRadius * 0.65));
    }

    if (animate && targetRadius > r0 + 0.0005) {
      this.activeBlooms.push({
        cx,
        cy,
        rCurr: r0,
        rTarget: targetRadius,
        harmonics,
        tau,
        drop,
      });
    } else if (!animate) {
      this._subdivideAll(cx, cy, targetRadius * 3.8);
    }

    return drop;
  }

  // Feed extra paint into an already-placed drop (holding down mouse in Damla mode)
  growLatestDrop(cx, cy, extraRadius, pigment) {
    // Look for an active bloom near (cx, cy) or boost the latest drop
    for (let i = this.activeBlooms.length - 1; i >= 0; i--) {
      const b = this.activeBlooms[i];
      const d2 = (b.cx - cx) ** 2 + (b.cy - cy) ** 2;
      if (d2 < 0.004) {
        b.rTarget = Math.min(0.32, Math.sqrt(b.rTarget * b.rTarget + extraRadius * extraRadius));
        return;
      }
    }
    // If previous bloom already settled, start a gentle concentric growth pulse
    const last = this.drops[this.drops.length - 1];
    if (last && last.rgb === pigment.rgb) {
      const harmonics = { a2: 0.015, c2: 1, s2: 0, a3: 0.008, c3: 1, s3: 0 };
      this._applyRadialPush(cx, cy, extraRadius * extraRadius, harmonics, 0.15);
      this.dirty = true;
    }
  }

  _applyRadialPush(cx, cy, dr2, harmonics, influenceHint) {
    if (dr2 <= 1e-10) return;
    const { a2, c2, s2, a3, c3, s3 } = harmonics;
    const hasHarmonics = (a2 > 0.0001 || a3 > 0.0001);
    const harmRangeSq = Math.max(0.06, (influenceHint * 4.5) ** 2);

    for (let dIdx = 0; dIdx < this.drops.length; dIdx++) {
      const drop = this.drops[dIdx];
      const v = drop.verts;
      const n = drop.count;

      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

      for (let i = 0; i < n; i++) {
        const ix = i * 2;
        const dx = v[ix] - cx;
        const dy = v[ix + 1] - cy;
        const distSq = dx * dx + dy * dy;

        let effDr2 = dr2;
        if (hasHarmonics && distSq < harmRangeSq && distSq > 1e-10) {
          const invD = 1.0 / Math.sqrt(distSq);
          const ux = dx * invD;
          const uy = dy * invD;
          const cos2 = ux * ux - uy * uy;
          const sin2 = 2 * ux * uy;
          const cos3 = ux * (4 * ux * ux - 3);
          const sin3 = uy * (3 - 4 * uy * uy);
          const f = 1.0 + a2 * (cos2 * c2 + sin2 * s2) + a3 * (cos3 * c3 + sin3 * s3);
          effDr2 = dr2 * f * f;
        }

        const scale = Math.sqrt(1.0 + effDr2 / (distSq + 1e-9));
        const nx = cx + dx * scale;
        const ny = cy + dy * scale;
        v[ix] = nx;
        v[ix + 1] = ny;

        if (nx < minX) minX = nx;
        if (nx > maxX) maxX = nx;
        if (ny < minY) minY = ny;
        if (ny > maxY) maxY = ny;
      }

      drop.minX = minX;
      drop.maxX = maxX;
      drop.minY = minY;
      drop.maxY = maxY;
    }

    // Also displace centers of other simultaneously-blooming drops so they never collide!
    for (let j = 0; j < this.activeBlooms.length; j++) {
      const ob = this.activeBlooms[j];
      const dx = ob.cx - cx;
      const dy = ob.cy - cy;
      const distSq = dx * dx + dy * dy;
      if (distSq > 1e-9) {
        const scale = Math.sqrt(1.0 + dr2 / (distSq + 1e-9));
        ob.cx = cx + dx * scale;
        ob.cy = cy + dy * scale;
      }
    }
  }

  // --------------------------------------------------------------------------
  // 2. BIZ (NEEDLE / STYLUS) — Two-Scale Divergence-Free Streamfunction + RK2
  // --------------------------------------------------------------------------
  applyStylusStroke(x0, y0, x1, y1, width, options = {}) {
    const {
      inertia = 0.36,    // Fraction of motion that coasts smoothly as viscous momentum
      ripple = true,
    } = options;

    const totalDx = x1 - x0;
    const totalDy = y1 - y0;
    const totalDist = Math.hypot(totalDx, totalDy);
    if (totalDist < 1e-5) return;

    const immediateFrac = 1.0 - inertia;
    const immDx = totalDx * immediateFrac;
    const immDy = totalDy * immediateFrac;

    this._deformStylusSegment(x0, y0, immDx, immDy, width);

    if (inertia > 0.02) {
      const coastDx = totalDx * inertia;
      const coastDy = totalDy * inertia;
      // Add decaying fluid impulse that coasts smoothly over ~170ms
      this.activeImpulses.push({
        type: 'stylus',
        cx: x0 + immDx,
        cy: y0 + immDy,
        remDx: coastDx,
        remDy: coastDy,
        width: width * 1.05,
        tau: 0.065,
      });
    }

    if (ripple && this.onRipple) {
      this.onRipple(x1, y1, Math.min(0.65, totalDist * 8.5), Math.max(0.015, width * 0.5));
    }

    this.dirty = true;
  }

  _deformStylusSegment(x0, y0, totalDx, totalDy, width) {
    const totalDist = Math.hypot(totalDx, totalDy);
    if (totalDist < 1e-6) return;

    const w1 = width * 0.36;
    const w2 = width;
    const w1Sq = w1 * w1;
    const w2Sq = w2 * w2;
    const maxStep = Math.max(0.004, w1 * 0.55);
    const subSteps = Math.min(18, Math.max(1, Math.ceil(totalDist / maxStep)));

    const stepDx = totalDx / subSteps;
    const stepDy = totalDy / subSteps;
    const ds = totalDist / subSteps;
    const mx = totalDx / totalDist;
    const my = totalDy / totalDist;
    const nx = -my;
    const ny = mx;

    const cullRad = width * 6.5;
    const cullRadSq = cullRad * cullRad;

    const minStrokeX = Math.min(x0, x0 + totalDx) - cullRad;
    const maxStrokeX = Math.max(x0, x0 + totalDx) + cullRad;
    const minStrokeY = Math.min(y0, y0 + totalDy) - cullRad;
    const maxStrokeY = Math.max(y0, y0 + totalDy) + cullRad;

    for (let dIdx = 0; dIdx < this.drops.length; dIdx++) {
      const drop = this.drops[dIdx];
      // Fast AABB rejection
      if (drop.maxX < minStrokeX || drop.minX > maxStrokeX ||
          drop.maxY < minStrokeY || drop.minY > maxStrokeY) {
        continue;
      }

      const v = drop.verts;
      const n = drop.count;

      for (let s = 0; s < subSteps; s++) {
        const cx = x0 + stepDx * (s + 0.5);
        const cy = y0 + stepDy * (s + 0.5);

        for (let i = 0; i < n; i++) {
          const ix = i * 2;
          const px = v[ix];
          const py = v[ix + 1];

          const rx1 = px - cx;
          const ry1 = py - cy;
          const r2_1 = rx1 * rx1 + ry1 * ry1;
          if (r2_1 > cullRadSq) continue;

          // RK2 Stage 1
          const dp1 = rx1 * mx + ry1 * my;
          const dn1 = rx1 * nx + ry1 * ny;
          const dp1Sq = dp1 * dp1;
          const dn1Sq = dn1 * dn1;
          const d1a = w1Sq + r2_1;
          const d1b = w2Sq + r2_1;
          const inv1a = 0.44 * w1Sq / (d1a * d1a);
          const inv1b = 0.56 * w2Sq / (d1b * d1b);
          const vp1 = ds * ((w1Sq + dp1Sq - dn1Sq) * inv1a + (w2Sq + dp1Sq - dn1Sq) * inv1b);
          const vn1 = ds * (2.0 * dp1 * dn1) * (inv1a + inv1b);
          const vx1 = vp1 * mx + vn1 * nx;
          const vy1 = vp1 * my + vn1 * ny;

          // RK2 Stage 2 (Midpoint)
          const rx2 = rx1 + 0.5 * vx1;
          const ry2 = ry1 + 0.5 * vy1;
          const r2_2 = rx2 * rx2 + ry2 * ry2;
          const dp2 = rx2 * mx + ry2 * my;
          const dn2 = rx2 * nx + ry2 * ny;
          const dp2Sq = dp2 * dp2;
          const dn2Sq = dn2 * dn2;
          const d2a = w1Sq + r2_2;
          const d2b = w2Sq + r2_2;
          const inv2a = 0.44 * w1Sq / (d2a * d2a);
          const inv2b = 0.56 * w2Sq / (d2b * d2b);
          const vp2 = ds * ((w1Sq + dp2Sq - dn2Sq) * inv2a + (w2Sq + dp2Sq - dn2Sq) * inv2b);
          const vn2 = ds * (2.0 * dp2 * dn2) * (inv2a + inv2b);

          v[ix] = px + vp2 * mx + vn2 * nx;
          v[ix + 1] = py + vp2 * my + vn2 * ny;
        }
      }

      drop.updateBounds();
      this._subdivideDrop(drop, this._getAdaptiveSegLen());
    }
  }

  // --------------------------------------------------------------------------
  // 3. TARAK (COMB) — Fast O(1)-Per-Vertex Periodic Multi-Tooth Streamfunction
  // --------------------------------------------------------------------------
  applyCombStroke(x0, y0, x1, y1, toothSpacing, combAxisX, combAxisY, phaseOffset = 0, options = {}) {
    const {
      inertia = 0.25,
      ripple = true,
    } = options;

    const totalDx = x1 - x0;
    const totalDy = y1 - y0;
    const totalDist = Math.hypot(totalDx, totalDy);
    if (totalDist < 1e-5) return;

    const immediateFrac = 1.0 - inertia;
    const immDx = totalDx * immediateFrac;
    const immDy = totalDy * immediateFrac;

    this._deformCombSegment(x0, y0, immDx, immDy, toothSpacing, combAxisX, combAxisY, phaseOffset);

    if (inertia > 0.02) {
      this.activeImpulses.push({
        type: 'comb',
        cx: x0 + immDx,
        cy: y0 + immDy,
        remDx: totalDx * inertia,
        remDy: totalDy * inertia,
        toothSpacing,
        combAxisX,
        combAxisY,
        phaseOffset,
        tau: 0.060,
      });
    }

    if (ripple && this.onRipple) {
      this.onRipple(x1, y1, Math.min(0.45, totalDist * 5.0), 0.04);
    }

    this.dirty = true;
  }

  _deformCombSegment(x0, y0, totalDx, totalDy, spacing, combNx, combNy, phaseOffset) {
    const totalDist = Math.hypot(totalDx, totalDy);
    if (totalDist < 1e-6) return;

    // Movement unit vector (m) and perpendicular vector (n)
    const mx = totalDx / totalDist;
    const my = totalDy / totalDist;
    // Ensure comb bar axis is orthogonal to movement or projected cleanly
    // In real Ebru, teeth lie along (combNx, combNy) spaced by `spacing`
    // Project teeth perpendicular spacing onto normal of motion:
    const w = spacing * 0.36;
    const w1 = w * 0.42;
    const w2 = w;
    const w1Sq = w1 * w1;
    const w2Sq = w2 * w2;

    const maxStep = Math.max(0.004, w1 * 0.65);
    const subSteps = Math.min(14, Math.max(1, Math.ceil(totalDist / maxStep)));

    const stepDx = totalDx / subSteps;
    const stepDy = totalDy / subSteps;
    const ds = totalDist / subSteps;

    // Orthogonal normal to drag direction for streamfunction local frame
    const moveNx = -my;
    const moveNy = mx;

    // Perpendicular to comb bar for exact AABB & vertex culling at any angle
    const barPerpX = combNy;
    const barPerpY = -combNx;
    const barShiftEnd = totalDx * barPerpX + totalDy * barPerpY;
    const minBarShift = Math.min(0, barShiftEnd);
    const maxBarShift = Math.max(0, barShiftEnd);

    const reachAlong = w * 5.2;
    const invSpacing = 1.0 / spacing;
    const segLen = this._getAdaptiveSegLen();

    for (let dIdx = 0; dIdx < this.drops.length; dIdx++) {
      const drop = this.drops[dIdx];
      // Exact check if drop overlaps the comb bar sweep band
      const p00 = (drop.minX - x0) * barPerpX + (drop.minY - y0) * barPerpY;
      const p10 = (drop.maxX - x0) * barPerpX + (drop.minY - y0) * barPerpY;
      const p01 = (drop.minX - x0) * barPerpX + (drop.maxY - y0) * barPerpY;
      const p11 = (drop.maxX - x0) * barPerpX + (drop.maxY - y0) * barPerpY;
      const dropMinP = Math.min(p00, p10, p01, p11);
      const dropMaxP = Math.max(p00, p10, p01, p11);
      if (dropMaxP < minBarShift - reachAlong || dropMinP > maxBarShift + reachAlong) {
        continue;
      }

      const v = drop.verts;
      const n = drop.count;
      let touched = false;

      for (let s = 0; s < subSteps; s++) {
        const cx = x0 + stepDx * (s + 0.5);
        const cy = y0 + stepDy * (s + 0.5);

        for (let i = 0; i < n; i++) {
          const ix = i * 2;
          const px = v[ix];
          const py = v[ix + 1];

          const rx = px - cx;
          const ry = py - cy;

          // Exact perpendicular distance from comb bar
          const distFromBar = rx * barPerpX + ry * barPerpY;
          if (distFromBar < -reachAlong || distFromBar > reachAlong) continue;
          touched = true;

          // Coordinate along comb bar (determines nearest teeth)
          const uCoord = px * combNx + py * combNy - phaseOffset;
          const k0 = Math.round(uCoord * invSpacing);

          // Helper: sum streamfunction velocity from 5 nearest teeth (k0-2 .. k0+2)
          let vx1 = 0, vy1 = 0;
          for (let dk = -2; dk <= 2; dk++) {
            const toothU = (k0 + dk) * spacing + phaseOffset;
            // Tooth world position lies along comb bar passing through (cx, cy)
            const curBarU = cx * combNx + cy * combNy;
            const shiftU = toothU - curBarU;
            const tx = cx + shiftU * combNx;
            const ty = cy + shiftU * combNy;

            const trx = px - tx;
            const try_ = py - ty;
            const dp = trx * mx + try_ * my;
            const dn = trx * moveNx + try_ * moveNy;
            const r2 = dp * dp + dn * dn;
            if (r2 > reachAlong * reachAlong) continue;

            const dp2 = dp * dp;
            const dn2 = dn * dn;
            const da = w1Sq + r2;
            const db = w2Sq + r2;
            const ia = 0.38 * w1Sq / (da * da);
            const ib = 0.62 * w2Sq / (db * db);
            const vp = ds * ((w1Sq + dp2 - dn2) * ia + (w2Sq + dp2 - dn2) * ib);
            const vn = ds * (2.0 * dp * dn) * (ia + ib);
            vx1 += vp * mx + vn * moveNx;
            vy1 += vp * my + vn * moveNy;
          }

          // RK2 Midpoint evaluation
          const midX = px + 0.5 * vx1;
          const midY = py + 0.5 * vy1;
          const curBarU = cx * combNx + cy * combNy;
          let vx2 = 0, vy2 = 0;
          for (let dk = -2; dk <= 2; dk++) {
            const toothU = (k0 + dk) * spacing + phaseOffset;
            const shiftU = toothU - curBarU;
            const tx = cx + shiftU * combNx;
            const ty = cy + shiftU * combNy;

            const trx = midX - tx;
            const try_ = midY - ty;
            const dp = trx * mx + try_ * my;
            const dn = trx * moveNx + try_ * moveNy;
            const r2 = dp * dp + dn * dn;
            if (r2 > reachAlong * reachAlong) continue;

            const dp2 = dp * dp;
            const dn2 = dn * dn;
            const da = w1Sq + r2;
            const db = w2Sq + r2;
            const ia = 0.38 * w1Sq / (da * da);
            const ib = 0.62 * w2Sq / (db * db);
            const vp = ds * ((w1Sq + dp2 - dn2) * ia + (w2Sq + dp2 - dn2) * ib);
            const vn = ds * (2.0 * dp * dn) * (ia + ib);
            vx2 += vp * mx + vn * moveNx;
            vy2 += vp * my + vn * moveNy;
          }

          v[ix] = px + vx2;
          v[ix + 1] = py + vy2;
        }
      }

      if (touched) {
        drop.updateBounds();
        this._subdivideDrop(drop, segLen);
      }
    }
  }

  // --------------------------------------------------------------------------
  // 4. GİRDAP (BÜLBÜL YUVASI) — Exact Area-Preserving Lamb-Oseen Vortex
  // --------------------------------------------------------------------------
  applyVortex(cx, cy, sigma, angleRad, ripple = true) {
    if (Math.abs(angleRad) < 1e-5) return;

    const twoSigmaSq = 2.0 * sigma * sigma;
    const cullRad = sigma * 3.6;
    const cullRadSq = cullRad * cullRad;
    const segLen = this._getAdaptiveSegLen();

    for (let dIdx = 0; dIdx < this.drops.length; dIdx++) {
      const drop = this.drops[dIdx];
      if (drop.maxX < cx - cullRad || drop.minX > cx + cullRad ||
          drop.maxY < cy - cullRad || drop.minY > cy + cullRad) {
        continue;
      }

      const v = drop.verts;
      const n = drop.count;
      let touched = false;

      for (let i = 0; i < n; i++) {
        const ix = i * 2;
        const rx = v[ix] - cx;
        const ry = v[ix + 1] - cy;
        const r2 = rx * rx + ry * ry;
        if (r2 > cullRadSq) continue;
        touched = true;

        const theta = angleRad * Math.exp(-r2 / twoSigmaSq);
        const c = Math.cos(theta);
        const s = Math.sin(theta);
        v[ix] = cx + rx * c - ry * s;
        v[ix + 1] = cy + rx * s + ry * c;
      }

      if (touched) {
        drop.updateBounds();
        this._subdivideDrop(drop, segLen);
      }
    }

    if (ripple && this.onRipple) {
      this.onRipple(cx, cy, 0.25, sigma * 0.45);
    }

    this.dirty = true;
  }

  // --------------------------------------------------------------------------
  // 5. REAL-TIME SIMULATION STEP (Active Blooms + Viscous Coasting)
  // --------------------------------------------------------------------------
  step(dt) {
    const clampedDt = Math.min(dt, 0.033);
    let anyChanged = false;

    // A. Animate blooming drops (Marangoni / surface-tension spreading)
    if (this.activeBlooms.length > 0) {
      anyChanged = true;
      for (let i = this.activeBlooms.length - 1; i >= 0; i--) {
        const b = this.activeBlooms[i];
        const factor = 1.0 - Math.exp(-clampedDt / b.tau);
        let rNext = b.rCurr + (b.rTarget - b.rCurr) * factor;
        const finished = (b.rTarget - rNext) < 0.00045;
        if (finished) rNext = b.rTarget;

        const dr2 = rNext * rNext - b.rCurr * b.rCurr;
        b.rCurr = rNext;

        if (dr2 > 1e-10) {
          this._applyRadialPush(b.cx, b.cy, dr2, b.harmonics, b.rTarget);
        }

        if (finished) {
          this.activeBlooms.splice(i, 1);
        }
      }

      // Periodically subdivide stretched rings during bloom
      this._subdivTick++;
      if (this._subdivTick % 3 === 0 || this.activeBlooms.length === 0) {
        this._subdivideAll();
        this._cullOffscreenDrops();
      }
    }

    // B. Animate viscous fluid coasting impulses (kitre momentum)
    if (this.activeImpulses.length > 0) {
      anyChanged = true;
      for (let i = this.activeImpulses.length - 1; i >= 0; i--) {
        const imp = this.activeImpulses[i];
        const frac = 1.0 - Math.exp(-clampedDt / imp.tau);
        const stepDx = imp.remDx * frac;
        const stepDy = imp.remDy * frac;

        if (imp.type === 'stylus') {
          this._deformStylusSegment(imp.cx, imp.cy, stepDx, stepDy, imp.width);
        } else if (imp.type === 'comb') {
          this._deformCombSegment(
            imp.cx, imp.cy, stepDx, stepDy,
            imp.toothSpacing, imp.combAxisX, imp.combAxisY, imp.phaseOffset
          );
        }

        imp.cx += stepDx;
        imp.cy += stepDy;
        imp.remDx -= stepDx;
        imp.remDy -= stepDy;

        if (imp.remDx * imp.remDx + imp.remDy * imp.remDy < 1e-8) {
          this.activeImpulses.splice(i, 1);
        }
      }
    }

    if (anyChanged) {
      this.dirty = true;
    }
    return anyChanged;
  }

  // --------------------------------------------------------------------------
  // 6. ADAPTIVE 4-POINT SUBDIVISION & COLLINEAR DECIMATION
  // --------------------------------------------------------------------------
  _subdivideAll(cx = null, cy = null, radius = Infinity) {
    const segLen = this._getAdaptiveSegLen();
    for (let i = 0; i < this.drops.length; i++) {
      const drop = this.drops[i];
      if (cx !== null) {
        if (drop.maxX < cx - radius || drop.minX > cx + radius ||
            drop.maxY < cy - radius || drop.minY > cy + radius) {
          continue;
        }
      }
      this._subdivideDrop(drop, segLen);
    }
  }

  _subdivideDrop(drop, maxSegLen) {
    if (this.totalVertices >= this.hardVertBudget) return;
    const n = drop.count;
    if (n >= this.maxVertsPerDrop) return;

    const maxSegSq = maxSegLen * maxSegLen;
    const v = drop.verts;

    // Quick scan to see if ANY edge actually needs subdivision
    let needsSub = false;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const dx = v[j * 2] - v[i * 2];
      const dy = v[j * 2 + 1] - v[i * 2 + 1];
      if (dx * dx + dy * dy > maxSegSq) {
        needsSub = true;
        break;
      }
    }
    if (!needsSub) return;

    const out = this._scratchVerts;
    let outCount = 0;
    const maxAllowed = Math.min(
      this.maxVertsPerDrop,
      n + Math.max(0, this.hardVertBudget - this.totalVertices)
    );

    const minDecimateSq = (maxSegLen * 0.14) ** 2;

    for (let i = 0; i < n; i++) {
      const i0 = (i - 1 + n) % n;
      const i1 = i;
      const i2 = (i + 1) % n;
      const i3 = (i + 2) % n;

      const x1 = v[i1 * 2], y1 = v[i1 * 2 + 1];
      const x2 = v[i2 * 2], y2 = v[i2 * 2 + 1];

      // Always keep p1 unless ultra-tiny nearly-collinear edge
      if (outCount > 0 && n > 96) {
        const px = out[(outCount - 1) * 2];
        const py = out[(outCount - 1) * 2 + 1];
        const dPrevSq = (x1 - px) ** 2 + (y1 - py) ** 2;
        if (dPrevSq < minDecimateSq) {
          // Check collinearity with next point
          const cross = Math.abs((x1 - px) * (y2 - py) - (y1 - py) * (x2 - px));
          if (cross < minDecimateSq * 0.12) {
            continue;
          }
        }
      }

      if (outCount < maxAllowed) {
        out[outCount * 2] = x1;
        out[outCount * 2 + 1] = y1;
        outCount++;
      }

      const dx = x2 - x1;
      const dy = y2 - y1;
      const segSq = dx * dx + dy * dy;

      if (segSq > maxSegSq && outCount < maxAllowed - 1) {
        // Gentle 4-point Dyn-Levin-Gregory curve midpoint (smooth C1 without overshoot!)
        const x0 = v[i0 * 2], y0 = v[i0 * 2 + 1];
        const x3 = v[i3 * 2], y3 = v[i3 * 2 + 1];

        let mx = 0.5 * (x1 + x2);
        let my = 0.5 * (y1 + y2);

        // Curvature offset
        const ox = 0.052 * ((x1 - x0) + (x2 - x3));
        const oy = 0.052 * ((y1 - y0) + (y2 - y3));
        const oSq = ox * ox + oy * oy;
        const maxOffSq = segSq * 0.018; // Clamp curvature offset to prevent any self-crossing
        if (oSq > maxOffSq && oSq > 1e-12) {
          const clampScale = Math.sqrt(maxOffSq / oSq);
          mx += ox * clampScale;
          my += oy * clampScale;
        } else {
          mx += ox;
          my += oy;
        }

        out[outCount * 2] = mx;
        out[outCount * 2 + 1] = my;
        outCount++;
      }
    }

    if (outCount !== n) {
      if (drop.verts.length < outCount * 2) {
        // Grow capacity geometrically
        let newCap = drop.verts.length * 2;
        while (newCap < outCount * 2) newCap *= 2;
        drop.verts = new Float32Array(Math.min(newCap, this.maxVertsPerDrop * 2));
      }
      drop.verts.set(out.subarray(0, outCount * 2), 0);
      this.totalVertices += (outCount - drop.count);
      drop.count = outCount;
    }
  }

  _cullOffscreenDrops() {
    // Remove drops completely pushed far outside the tray bounds
    const margin = 0.35;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (d.maxX < -margin || d.minX > this.aspect + margin ||
          d.maxY < -margin || d.minY > 1.0 + margin) {
        // Ensure it's not actively blooming
        const isBlooming = this.activeBlooms.some((b) => b.drop === d);
        if (!isBlooming) {
          this.totalVertices -= d.count;
          this.drops.splice(i, 1);
        }
      }
    }
  }
}
