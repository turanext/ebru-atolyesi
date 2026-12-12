// ============================================================================
// LIGHTWEIGHT 2D DAMPED KITRE WATER SURFACE RIPPLE SIMULATOR
// Produces delicate transient surface-tension waves when drops hit or biz glides.
// Settles back to pure calm matte/velvet pigment once ripples damp out.
// ============================================================================
import * as THREE from 'three';
import { TRAY_ASPECT } from './physics.js';

export class WaterWaveSim {
  constructor(width = 160, height = 112) {
    this.w = width;
    this.h = height;
    const size = width * height;

    this.prev = new Float32Array(size);
    this.curr = new Float32Array(size);
    this.next = new Float32Array(size);

    // Packed RGBA8 texture: R = normalX, G = normalY, B = height, A = 255
    this.texData = new Uint8Array(size * 4);
    for (let i = 0; i < size; i++) {
      this.texData[i * 4] = 128;
      this.texData[i * 4 + 1] = 128;
      this.texData[i * 4 + 2] = 128;
      this.texData[i * 4 + 3] = 255;
    }

    this.texture = new THREE.DataTexture(
      this.texData,
      width,
      height,
      THREE.RGBAFormat,
      THREE.UnsignedByteType
    );
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.texture.needsUpdate = true;

    this.active = false;
    this.energy = 0;
  }

  // Inject ripple at tray normalized coordinates x in [0, TRAY_ASPECT], y in [0, 1]
  disturb(tx, ty, strength = 0.5, radiusNorm = 0.03) {
    const u = tx / TRAY_ASPECT;
    const v = ty;
    if (u < -0.05 || u > 1.05 || v < -0.05 || v > 1.05) return;

    const gx = Math.round(u * (this.w - 1));
    const gy = Math.round(v * (this.h - 1));
    const radCells = Math.max(2, Math.min(10, Math.round(radiusNorm * this.h)));
    const radSq = radCells * radCells;

    const minX = Math.max(1, gx - radCells);
    const maxX = Math.min(this.w - 2, gx + radCells);
    const minY = Math.max(1, gy - radCells);
    const maxY = Math.min(this.h - 2, gy + radCells);

    for (let y = minY; y <= maxY; y++) {
      const dy = y - gy;
      const row = y * this.w;
      for (let x = minX; x <= maxX; x++) {
        const dx = x - gx;
        const d2 = dx * dx + dy * dy;
        if (d2 >= radSq) continue;
        const falloff = 1.0 - d2 / radSq;
        this.curr[row + x] += strength * falloff * falloff * 0.42;
      }
    }

    this.active = true;
    this.energy = Math.max(this.energy, Math.abs(strength));
  }

  step() {
    if (!this.active) return false;

    const w = this.w;
    const h = this.h;
    const prev = this.prev;
    const curr = this.curr;
    const next = this.next;

    // Thick viscous kitre wave propagation & damping
    const c2 = 0.21;
    const damp = 0.935;
    let maxAbs = 0;

    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = row + x;
        const lap =
          curr[idx - 1] + curr[idx + 1] +
          curr[idx - w] + curr[idx + w] -
          4.0 * curr[idx];
        const val = (2.0 * curr[idx] - prev[idx] + c2 * lap) * damp;
        next[idx] = val;
        const a = Math.abs(val);
        if (a > maxAbs) maxAbs = a;
      }
    }

    // Rotate buffers
    this.prev = curr;
    this.curr = next;
    this.next = prev;

    // Pack subtle slope normals into RGBA8 DataTexture
    const data = this.texData;
    const cur = this.curr;
    const slopeScale = 340.0;

    if (maxAbs < 0.00035) {
      // Settle cleanly to perfectly flat water
      this.curr.fill(0);
      this.prev.fill(0);
      for (let i = 0; i < w * h; i++) {
        const p = i * 4;
        data[p] = 128;
        data[p + 1] = 128;
        data[p + 2] = 128;
      }
      this.texture.needsUpdate = true;
      this.active = false;
      this.energy = 0;
      return true;
    }

    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = row + x;
        const dx = cur[idx + 1] - cur[idx - 1];
        const dy = cur[idx + w] - cur[idx - w];
        const p = idx * 4;
        data[p] = Math.max(0, Math.min(255, Math.round(128 + dx * slopeScale)));
        data[p + 1] = Math.max(0, Math.min(255, Math.round(128 + dy * slopeScale)));
        data[p + 2] = Math.max(0, Math.min(255, Math.round(128 + cur[idx] * 200)));
      }
    }

    this.texture.needsUpdate = true;
    this.energy = maxAbs;
    return true;
  }

  clear() {
    this.prev.fill(0);
    this.curr.fill(0);
    this.next.fill(0);
    for (let i = 0; i < this.w * this.h; i++) {
      const p = i * 4;
      this.texData[p] = 128;
      this.texData[p + 1] = 128;
      this.texData[p + 2] = 128;
    }
    this.texture.needsUpdate = true;
    this.active = false;
    this.energy = 0;
  }
}
