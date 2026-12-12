import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  trayUVToScreen,
  computePaperMirrorUV,
  exportPixelToGLTexel,
  getCombAxisForScreenMode,
} from '../src/orientation.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RENDERER_SRC = readFileSync(resolve(__dirname, '../src/renderer.js'), 'utf8');

function assertClose(actual, expected, msg) {
  assert.ok(
    Math.abs(actual - expected) < 1e-9,
    `${msg}: expected ${expected}, got ${actual}`
  );
}

// Helper: evaluate a synthetic 4-quadrant painting defined in SCREEN space
// Top-Left = RED, Top-Right = GREEN, Bottom-Left = BLUE, Bottom-Right = YELLOW
function screenQuadrantColor(sx, sy) {
  const top = sy >= 0.5;
  const left = sx < 0.5;
  if (top && left) return 'RED';
  if (top && !left) return 'GREEN';
  if (!top && left) return 'BLUE';
  return 'YELLOW';
}

// Evaluate what color lives at texture UV (u, v) when painted while viewing in `isPortrait`
function sampleTrayTexture(u, v, isPortrait) {
  const { sx, sy } = trayUVToScreen(u, v, isPortrait);
  return screenQuadrantColor(sx, sy);
}

test('Landscape (0°): 3D Paper Transfer mirrors horizontally and keeps Top at Top', () => {
  const testUVs = [
    [0.15, 0.85], // Screen Top-Left
    [0.85, 0.85], // Screen Top-Right
    [0.15, 0.15], // Screen Bottom-Left
    [0.85, 0.15], // Screen Bottom-Right
    [0.23, 0.71], // Asymmetric interior point
  ];

  for (const [u, v] of testUVs) {
    const screenBefore = trayUVToScreen(u, v, false);
    const sampledUV = computePaperMirrorUV(u, v, false);
    const sourceScreen = trayUVToScreen(sampledUV.u, sampledUV.v, false);

    // Horizontal mirror: sx flips (1 - sx), vertical sy MUST NOT flip!
    assertClose(sourceScreen.sx, 1 - screenBefore.sx, `Landscape sx mirror at (${u},${v})`);
    assertClose(sourceScreen.sy, screenBefore.sy, `Landscape sy preserved at (${u},${v})`);
  }
});

test('Portrait Mobile (+90° CCW): 3D Paper Transfer mirrors horizontally and NEVER flips upside down', () => {
  const testUVs = [
    [0.85, 0.85], // Screen Top-Left (u=0.85 -> sy=0.85, v=0.85 -> sx=0.15)
    [0.85, 0.15], // Screen Top-Right (u=0.85 -> sy=0.85, v=0.15 -> sx=0.85)
    [0.15, 0.85], // Screen Bottom-Left (u=0.15 -> sy=0.15, v=0.85 -> sx=0.15)
    [0.15, 0.15], // Screen Bottom-Right (u=0.15 -> sy=0.15, v=0.15 -> sx=0.85)
    [0.77, 0.31], // Asymmetric interior point
  ];

  for (const [u, v] of testUVs) {
    const screenBefore = trayUVToScreen(u, v, true);
    const sampledUV = computePaperMirrorUV(u, v, true);
    const sourceScreen = trayUVToScreen(sampledUV.u, sampledUV.v, true);

    // Horizontal mirror on portrait phone: sx flips (1 - sx), sy MUST stay identical (not upside down!)
    assertClose(sourceScreen.sx, 1 - screenBefore.sx, `Portrait sx mirror at (${u},${v})`);
    assertClose(sourceScreen.sy, screenBefore.sy, `Portrait sy MUST NOT flip at (${u},${v})`);
  }

  // Explicit 4-quadrant check on portrait screen:
  // Top-Left on paper (u=0.85, v=0.85) must show GREEN (original Top-Right), NOT BLUE or YELLOW!
  const paperTopLeft = computePaperMirrorUV(0.85, 0.85, true);
  assert.equal(sampleTrayTexture(paperTopLeft.u, paperTopLeft.v, true), 'GREEN');

  // Top-Right on paper (u=0.85, v=0.15) must show RED (original Top-Left)!
  const paperTopRight = computePaperMirrorUV(0.85, 0.15, true);
  assert.equal(sampleTrayTexture(paperTopRight.u, paperTopRight.v, true), 'RED');

  // Bottom-Left on paper (u=0.15, v=0.85) must show YELLOW (original Bottom-Right)!
  const paperBottomLeft = computePaperMirrorUV(0.15, 0.85, true);
  assert.equal(sampleTrayTexture(paperBottomLeft.u, paperBottomLeft.v, true), 'YELLOW');

  // Bottom-Right on paper (u=0.15, v=0.15) must show BLUE (original Bottom-Left)!
  const paperBottomRight = computePaperMirrorUV(0.15, 0.15, true);
  assert.equal(sampleTrayTexture(paperBottomRight.u, paperBottomRight.v, true), 'BLUE');
});

test('2K PNG Export pixel mapping matches 3D paper mirror in BOTH Landscape and Portrait', () => {
  const texW = 20;
  const texH = 14;

  for (const isPortrait of [false, true]) {
    // Build synthetic GL readPixels buffer (ry=0 is bottom v=0, ry=texH-1 is top v=1)
    const glGrid = Array.from({ length: texH }, (_, ry) =>
      Array.from({ length: texW }, (_, rx) => {
        const u = (rx + 0.5) / texW;
        const v = (ry + 0.5) / texH;
        return sampleTrayTexture(u, v, isPortrait);
      })
    );

    const outW = isPortrait ? texH : texW;
    const outH = isPortrait ? texW : texH;

    // Sample quadrant centers of exported PNG (ox=left->right, oy=top->bottom)
    const samplePNG = (ox, oy) => {
      const { rx, ry } = exportPixelToGLTexel(ox, oy, texW, texH, isPortrait, true);
      assert.ok(rx >= 0 && rx < texW, `rx out of bounds: ${rx}`);
      assert.ok(ry >= 0 && ry < texH, `ry out of bounds: ${ry}`);
      return glGrid[ry][rx];
    };

    const leftX = Math.floor(outW * 0.2);
    const rightX = Math.floor(outW * 0.8);
    const topY = Math.floor(outH * 0.2);
    const botY = Math.floor(outH * 0.8);

    const modeLabel = isPortrait ? 'Portrait' : 'Landscape';
    assert.equal(samplePNG(leftX, topY), 'GREEN', `${modeLabel} PNG Top-Left should mirror Top-Right (GREEN)`);
    assert.equal(samplePNG(rightX, topY), 'RED', `${modeLabel} PNG Top-Right should mirror Top-Left (RED)`);
    assert.equal(samplePNG(leftX, botY), 'YELLOW', `${modeLabel} PNG Bottom-Left should mirror Bottom-Right (YELLOW)`);
    assert.equal(samplePNG(rightX, botY), 'BLUE', `${modeLabel} PNG Bottom-Right should mirror Bottom-Left (BLUE)`);
  }
});

test('Comb axis aligns with screen horizontal/vertical sweeps in both Landscape and Portrait', () => {
  assert.deepEqual(getCombAxisForScreenMode('vertical', false), { x: 0, y: 1 });
  assert.deepEqual(getCombAxisForScreenMode('horizontal', false), { x: 1, y: 0 });
  assert.deepEqual(getCombAxisForScreenMode('vertical', true), { x: 1, y: 0 });
  assert.deepEqual(getCombAxisForScreenMode('horizontal', true), { x: 0, y: 1 });
  assert.equal(getCombAxisForScreenMode('auto', true), null);
});

test('Renderer GLSL PAPER_FS/PAPER_VS shaders wire uPortrait uniform and exportPixelToGLTexel', () => {
  assert.match(RENDERER_SRC, /uniform float uPortrait;/, 'PAPER_FS/VS must declare uPortrait uniform');
  assert.match(
    RENDERER_SRC,
    /uPortrait\s*>\s*0\.5\s*\?\s*vec2\(vUv\.x,\s*1\.0\s*-\s*vUv\.y\)\s*:\s*vec2\(1\.0\s*-\s*vUv\.x,\s*vUv\.y\)/,
    'PAPER_FS must flip vUv.y in portrait and vUv.x in landscape'
  );
  assert.match(
    RENDERER_SRC,
    /this\.paperUniforms\.uPortrait\.value\s*=\s*isPortrait\s*\?\s*1\.0\s*:\s*0\.0/,
    'resize() must sync paperUniforms.uPortrait with isPortrait'
  );
  assert.match(
    RENDERER_SRC,
    /exportPixelToGLTexel\(ox,\s*oy,\s*w,\s*h,\s*isPortrait,\s*true\)/,
    '_buildExportCanvas() must use shared exportPixelToGLTexel mapping'
  );
});
