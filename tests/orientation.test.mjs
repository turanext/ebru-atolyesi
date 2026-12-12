import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createDefaultPaperTransform,
  applyScreenFlipX,
  applyScreenFlipY,
  applyScreenRotateCW,
  trayUVToScreen,
  computePaperMirrorUV,
  getExportDimensions,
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

// Synthetic 4-quadrant painting defined in SCREEN space:
// Top-Left = RED, Top-Right = GREEN, Bottom-Left = BLUE, Bottom-Right = YELLOW
function screenQuadrantColor(sx, sy) {
  const top = sy >= 0.5;
  const left = sx < 0.5;
  if (top && left) return 'RED';
  if (top && !left) return 'GREEN';
  if (!top && left) return 'BLUE';
  return 'YELLOW';
}

function sampleTrayTexture(u, v, isPortrait) {
  const { sx, sy } = trayUVToScreen(u, v, isPortrait);
  return screenQuadrantColor(sx, sy);
}

// Helper: sample the 4 quadrants [TL, TR, BL, BR] of exported PNG under any transform
function sampleExportQuadrants(isPortrait, transform) {
  const texW = 20;
  const texH = 14;
  const glGrid = Array.from({ length: texH }, (_, ry) =>
    Array.from({ length: texW }, (_, rx) => {
      const u = (rx + 0.5) / texW;
      const v = (ry + 0.5) / texH;
      return sampleTrayTexture(u, v, isPortrait);
    })
  );

  const { width: outW, height: outH } = getExportDimensions(
    texW,
    texH,
    isPortrait,
    transform.rotateTurns
  );

  const pick = (fx, fy) => {
    const ox = Math.floor(outW * fx);
    const oy = Math.floor(outH * fy);
    const { rx, ry } = exportPixelToGLTexel(ox, oy, texW, texH, isPortrait, transform);
    assert.ok(rx >= 0 && rx < texW, `rx out of bounds: ${rx}`);
    assert.ok(ry >= 0 && ry < texH, `ry out of bounds: ${ry}`);
    return glGrid[ry][rx];
  };

  return {
    outW,
    outH,
    TL: pick(0.2, 0.2),
    TR: pick(0.8, 0.2),
    BL: pick(0.2, 0.8),
    BR: pick(0.8, 0.8),
  };
}

// Reference 2x2 quadrant transform operations in viewer screen space:
// Original tray screen quadrants: { TL: RED, TR: GREEN, BL: BLUE, BR: YELLOW }
const flipQuadsX = (q) => ({ TL: q.TR, TR: q.TL, BL: q.BR, BR: q.BL });
const flipQuadsY = (q) => ({ TL: q.BL, TR: q.BR, BL: q.TL, BR: q.TR });
const rotateQuadsCW = (q) => ({ TL: q.BL, TR: q.TL, BL: q.BR, BR: q.TR });

test('Landscape (0°): Default Paper Transfer mirrors horizontally and keeps Top at Top', () => {
  const testUVs = [
    [0.15, 0.85],
    [0.85, 0.85],
    [0.15, 0.15],
    [0.85, 0.15],
    [0.23, 0.71],
  ];

  for (const [u, v] of testUVs) {
    const screenBefore = trayUVToScreen(u, v, false);
    const sampledUV = computePaperMirrorUV(u, v, false);
    const sourceScreen = trayUVToScreen(sampledUV.u, sampledUV.v, false);

    assertClose(sourceScreen.sx, 1 - screenBefore.sx, `Landscape sx mirror at (${u},${v})`);
    assertClose(sourceScreen.sy, screenBefore.sy, `Landscape sy preserved at (${u},${v})`);
  }
});

test('Portrait Mobile (+90° CCW): Default Paper Transfer mirrors horizontally and NEVER flips upside down', () => {
  const testUVs = [
    [0.85, 0.85], // Screen Top-Left
    [0.85, 0.15], // Screen Top-Right
    [0.15, 0.85], // Screen Bottom-Left
    [0.15, 0.15], // Screen Bottom-Right
    [0.77, 0.31], // Asymmetric point
  ];

  for (const [u, v] of testUVs) {
    const screenBefore = trayUVToScreen(u, v, true);
    const sampledUV = computePaperMirrorUV(u, v, true);
    const sourceScreen = trayUVToScreen(sampledUV.u, sampledUV.v, true);

    assertClose(sourceScreen.sx, 1 - screenBefore.sx, `Portrait sx mirror at (${u},${v})`);
    assertClose(sourceScreen.sy, screenBefore.sy, `Portrait sy MUST NOT flip at (${u},${v})`);
  }
});

test('Interactive Flip X / Flip Y / Rotate 90° CW match viewer screen expectations in BOTH Landscape and Portrait', () => {
  const orig = { TL: 'RED', TR: 'GREEN', BL: 'BLUE', BR: 'YELLOW' };

  for (const isPortrait of [false, true]) {
    const mode = isPortrait ? 'Portrait' : 'Landscape';

    // 1. Default transfer = horizontal mirror of original tray
    let tf = createDefaultPaperTransform();
    let expected = flipQuadsX(orig);
    let actual = sampleExportQuadrants(isPortrait, tf);
    assert.deepEqual(
      { TL: actual.TL, TR: actual.TR, BL: actual.BL, BR: actual.BR },
      expected,
      `${mode}: default mirrored transfer`
    );

    // 2. Click Flip X -> restores exact un-mirrored 1:1 tray view!
    tf = applyScreenFlipX(tf);
    expected = flipQuadsX(expected);
    actual = sampleExportQuadrants(isPortrait, tf);
    assert.deepEqual(
      { TL: actual.TL, TR: actual.TR, BL: actual.BL, BR: actual.BR },
      orig,
      `${mode}: Flip X restores 1:1 original`
    );

    // 3. Click Rotate 90° CW -> quadrants rotate CW AND width/height swap!
    const prevW = actual.outW;
    const prevH = actual.outH;
    tf = applyScreenRotateCW(tf);
    expected = rotateQuadsCW(expected);
    actual = sampleExportQuadrants(isPortrait, tf);
    assert.equal(actual.outW, prevH, `${mode}: Rotate 90° swaps width`);
    assert.equal(actual.outH, prevW, `${mode}: Rotate 90° swaps height`);
    assert.deepEqual(
      { TL: actual.TL, TR: actual.TR, BL: actual.BL, BR: actual.BR },
      expected,
      `${mode}: Rotate 90° CW quadrants`
    );

    // 4. Click Flip X AFTER 90° rotation -> must flip horizontally RELATIVE TO VIEWER SCREEN!
    tf = applyScreenFlipX(tf);
    expected = flipQuadsX(expected);
    actual = sampleExportQuadrants(isPortrait, tf);
    assert.deepEqual(
      { TL: actual.TL, TR: actual.TR, BL: actual.BL, BR: actual.BR },
      expected,
      `${mode}: Screen-relative Flip X after 90° rotate`
    );

    // 5. Click Flip Y AFTER 90° rotation -> must flip vertically RELATIVE TO VIEWER SCREEN!
    tf = applyScreenFlipY(tf);
    expected = flipQuadsY(expected);
    actual = sampleExportQuadrants(isPortrait, tf);
    assert.deepEqual(
      { TL: actual.TL, TR: actual.TR, BL: actual.BL, BR: actual.BR },
      expected,
      `${mode}: Screen-relative Flip Y after 90° rotate`
    );

    // 6. Rotate 3 more times CW -> full 360° circle back to 90° state
    for (let k = 0; k < 3; k++) {
      tf = applyScreenRotateCW(tf);
      expected = rotateQuadsCW(expected);
      actual = sampleExportQuadrants(isPortrait, tf);
      assert.deepEqual(
        { TL: actual.TL, TR: actual.TR, BL: actual.BL, BR: actual.BR },
        expected,
        `${mode}: Rotate step +${k + 1}`
      );
    }
  }
});

test('Comb axis aligns with screen horizontal/vertical sweeps in both Landscape and Portrait', () => {
  assert.deepEqual(getCombAxisForScreenMode('vertical', false), { x: 0, y: 1 });
  assert.deepEqual(getCombAxisForScreenMode('horizontal', false), { x: 1, y: 0 });
  assert.deepEqual(getCombAxisForScreenMode('vertical', true), { x: 1, y: 0 });
  assert.deepEqual(getCombAxisForScreenMode('horizontal', true), { x: 0, y: 1 });
  assert.equal(getCombAxisForScreenMode('auto', true), null);
});

test('Renderer GLSL PAPER_FS/PAPER_VS shaders wire uPortrait, uFlipX, uFlipY and exportPixelToGLTexel', () => {
  assert.match(RENDERER_SRC, /uniform float uPortrait;/, 'PAPER_FS/VS must declare uPortrait');
  assert.match(RENDERER_SRC, /uniform float uFlipX;/, 'PAPER_FS must declare uFlipX');
  assert.match(RENDERER_SRC, /uniform float uFlipY;/, 'PAPER_FS must declare uFlipY');
  assert.match(
    RENDERER_SRC,
    /mix\(vUv\.x,\s*1\.0\s*-\s*vUv\.x,\s*uFlipY\),\s*mix\(vUv\.y,\s*1\.0\s*-\s*vUv\.y,\s*uFlipX\)/,
    'PAPER_FS portrait branch must apply uFlipX on vUv.y and uFlipY on vUv.x'
  );
  assert.match(
    RENDERER_SRC,
    /exportPixelToGLTexel\(ox,\s*oy,\s*w,\s*h,\s*isPortrait,\s*this\.paperTransform\)/,
    '_buildExportCanvas() must pass paperTransform into exportPixelToGLTexel'
  );
});
