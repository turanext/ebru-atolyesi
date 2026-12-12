// ============================================================================
// TRAY ORIENTATION, PAPER MIRROR, FLIP & 90° ROTATE TRANSFORMS (Dihedral D4)
// Single source of truth for Landscape (0°) and Portrait (+90° CCW) math,
// shared by the 3D Paper Transfer preview and 2K PNG export / share.
// ============================================================================

export function createDefaultPaperTransform() {
  // Real physical Ebru transfer: horizontal mirror (Left <-> Right), upright, 0° rotation
  return {
    flipX: true,
    flipY: false,
    rotateTurns: 0, // 0, 1, 2, 3 clockwise 90° turns on screen
  };
}

/**
 * Toggle horizontal flip relative to the viewer's current screen orientation
 * (works intuitively even after rotating the paper 90° or 270°!).
 */
export function applyScreenFlipX(transform) {
  const odd = (transform.rotateTurns & 1) === 1;
  return {
    ...transform,
    flipX: odd ? transform.flipX : !transform.flipX,
    flipY: odd ? !transform.flipY : transform.flipY,
  };
}

/**
 * Toggle vertical flip relative to the viewer's current screen orientation.
 */
export function applyScreenFlipY(transform) {
  const odd = (transform.rotateTurns & 1) === 1;
  return {
    ...transform,
    flipX: odd ? !transform.flipX : transform.flipX,
    flipY: odd ? transform.flipY : !transform.flipY,
  };
}

/**
 * Rotate paper 90° clockwise on screen.
 */
export function applyScreenRotateCW(transform) {
  return {
    ...transform,
    rotateTurns: (transform.rotateTurns + 1) % 4,
  };
}

/**
 * Forward projection from tray UV (u in [0,1], v in [0,1]) to screen normalized
 * coordinates (sx: 0=left..1=right, sy: 0=bottom..1=top).
 *
 * - Landscape (rotation.z = 0):     sx = u,     sy = v
 * - Portrait (rotation.z = +PI/2):  sx = 1 - v, sy = u
 */
export function trayUVToScreen(u, v, isPortrait) {
  if (!isPortrait) {
    return { sx: u, sy: v };
  }
  return { sx: 1 - v, sy: u };
}

/**
 * Computes the pigment texture UV sampled by the 3D Paper Transfer shader
 * given unrotated-frame flip flags (flipX, flipY) and viewport orientation.
 * Note: `rotateTurns` is applied physically to `paperMesh.rotation.z` in 3D!
 */
export function computePaperMirrorUV(u, v, isPortrait, transform = createDefaultPaperTransform()) {
  const { flipX, flipY } = transform;
  if (!isPortrait) {
    // Landscape: u = horizontal, v = vertical
    return {
      u: flipX ? (1 - u) : u,
      v: flipY ? (1 - v) : v,
    };
  }
  // Portrait (+90° CCW): v = horizontal, u = vertical
  return {
    u: flipY ? (1 - u) : u,
    v: flipX ? (1 - v) : v,
  };
}

/**
 * Computes exported PNG dimensions for a given tray texture size, orientation, and rotation.
 */
export function getExportDimensions(texW, texH, isPortrait, rotateTurns = 0) {
  const baseW = isPortrait ? texH : texW;
  const baseH = isPortrait ? texW : texH;
  const odd = (rotateTurns & 1) === 1;
  return {
    width: odd ? baseH : baseW,
    height: odd ? baseW : baseH,
  };
}

/**
 * Maps an output PNG pixel (ox: 0=left..outW-1=right, oy: 0=top..outH-1=bottom)
 * to the exact WebGL readPixels texel (rx: 0..texW-1, ry: 0=bottom..texH-1=top),
 * matching the 3D Paper Transfer preview for ALL combinations of
 * (isPortrait, flipX, flipY, rotateTurns)!
 */
export function exportPixelToGLTexel(
  ox,
  oy,
  texW,
  texH,
  isPortrait,
  transform = createDefaultPaperTransform()
) {
  // Back-compat boolean argument if someone passes `true`/`false`
  const normTransform =
    typeof transform === 'boolean'
      ? { flipX: transform, flipY: false, rotateTurns: 0 }
      : transform;

  const { flipX, flipY, rotateTurns = 0 } = normTransform;
  const baseW = isPortrait ? texH : texW;
  const baseH = isPortrait ? texW : texH;

  // 1. Inverse clockwise screen rotation -> base screen coordinates (bx, by)
  let bx, by;
  const turns = ((rotateTurns % 4) + 4) % 4;
  if (turns === 0) {
    bx = ox;
    by = oy;
  } else if (turns === 1) {
    // 90° CW: (bx, by) -> (baseH - 1 - by, bx)
    bx = oy;
    by = baseH - 1 - ox;
  } else if (turns === 2) {
    // 180°
    bx = baseW - 1 - ox;
    by = baseH - 1 - oy;
  } else {
    // 270° CW (90° CCW): (bx, by) -> (by, baseW - 1 - bx)
    bx = baseW - 1 - oy;
    by = ox;
  }

  // 2. Apply unrotated-frame flips (flipX, flipY)
  const fx = flipX ? (baseW - 1 - bx) : bx;
  const fy = flipY ? (baseH - 1 - by) : by;

  // 3. Map base screen pixel (fx, fy) to WebGL readPixels texel (rx, ry)
  if (!isPortrait) {
    return {
      rx: fx,
      ry: texH - 1 - fy,
    };
  }
  // Portrait (+90° CCW):
  // Screen Top (fy=0) -> rx=texW-1; Screen Left (fx=0) -> ry=texH-1
  return {
    rx: texW - 1 - fy,
    ry: texH - 1 - fx,
  };
}

/**
 * Returns the comb bar unit axis (x, y) in tray local coords
 * for a given UI sweep mode ('vertical' = horizontal screen pass, 'horizontal' = vertical screen pass).
 */
export function getCombAxisForScreenMode(combMode, isPortrait) {
  if (combMode === 'vertical') {
    return isPortrait ? { x: 1, y: 0 } : { x: 0, y: 1 };
  }
  if (combMode === 'horizontal') {
    return isPortrait ? { x: 0, y: 1 } : { x: 1, y: 0 };
  }
  return null;
}
