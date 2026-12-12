// ============================================================================
// TRAY ORIENTATION, PAPER MIRROR & EXPORT COORDINATE TRANSFORMS
// Single source of truth for Landscape (0°) and Portrait (+90° CCW) math.
// ============================================================================

/**
 * Forward projection from tray UV (u in [0,1], v in [0,1]) to screen normalized
 * coordinates (sx: 0=left..1=right, sy: 0=bottom..1=top).
 *
 * - Landscape (rotation.z = 0):
 *     sx = u, sy = v
 * - Portrait (rotation.z = +PI/2, 90° CCW):
 *     local (x = u - 0.5, y = v - 0.5) -> rotated (-y, +x)
 *     so sx = 1 - v, sy = u
 */
export function trayUVToScreen(u, v, isPortrait) {
  if (!isPortrait) {
    return { sx: u, sy: v };
  }
  return { sx: 1 - v, sy: u };
}

/**
 * Computes the pigment texture UV sampled by the 3D Paper Transfer shader
 * so that the print is ALWAYS horizontally mirrored on screen (Left <-> Right)
 * and NEVER flipped upside down (Top stays Top, Bottom stays Bottom),
 * in both Landscape (0°) and Portrait (+90° CCW).
 */
export function computePaperMirrorUV(u, v, isPortrait) {
  if (!isPortrait) {
    // Landscape: u is horizontal -> flip u
    return { u: 1 - u, v };
  }
  // Portrait (+90° CCW): v is horizontal, u is vertical -> flip v, keep u!
  return { u, v: 1 - v };
}

/**
 * Maps an output PNG canvas pixel (ox: 0=left..outW-1=right, oy: 0=top..outH-1=bottom)
 * to the corresponding WebGL readPixels texel (rx: 0..texW-1, ry: 0=bottom..texH-1=top).
 *
 * When `mirrored = true` (paper transfer), mirrors horizontally on screen
 * while preserving top-to-bottom orientation in both Landscape and Portrait!
 */
export function exportPixelToGLTexel(ox, oy, texW, texH, isPortrait, mirrored = true) {
  if (!isPortrait) {
    // Output size: texW x texH
    const rx = mirrored ? (texW - 1 - ox) : ox;
    const ry = texH - 1 - oy;
    return { rx, ry };
  }

  // Portrait (+90° CCW): output size is texH (width) x texW (height)
  // Screen Top (oy=0) -> u=1 (rx=texW-1); Screen Bottom (oy=texW-1) -> u=0 (rx=0)
  // Screen Left (ox=0) -> v=1 (ry=texH-1); Screen Right (ox=texH-1) -> v=0 (ry=0)
  // Horizontal screen mirror replaces ox with (texH - 1 - ox), so ry becomes ox!
  const rx = texW - 1 - oy;
  const ry = mirrored ? ox : (texH - 1 - ox);
  return { rx, ry };
}

/**
 * Returns the comb bar unit axis (combAxisX, combAxisY) in tray local coords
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
