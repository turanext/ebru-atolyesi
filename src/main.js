// ============================================================================
// EBRU ATÖLYESİ — MAIN STUDIO CONTROLLER & INTERACTION ORCHESTRATOR
// Connects UI controls, pointer/touch gestures, keyboard shortcuts,
// real-time physics engine, water ripples, animated presets, and Three.js view.
// ============================================================================
import { EbruEngine, TRAY_ASPECT } from './physics.js';
import { WaterWaveSim } from './waterWave.js';
import { EbruStudioRenderer } from './renderer.js';
import { PALETTES, createCustomPigment } from './palettes.js';
import { PresetChoreographer } from './presets.js';
import { getCombAxisForScreenMode } from './orientation.js';
import { TRANSLATIONS, SUPPORTED_LANGS, detectInitialLang, saveLang, getPigmentText } from './i18n.js';

// Tool IDs matching shader uToolType
const TOOL = {
  DAMLA: 0,
  SERPME: 1,
  INCE_BIZ: 2,
  KALIN_BIZ: 3,
  TARAK: 4,
  GIRDAP: 5,
};

// Application state
const state = {
  lang: detectInitialLang(),
  paletteId: 'klasik',
  activeColor: PALETTES.klasik.colors[0],
  tool: TOOL.DAMLA,

  // Tool parameters
  dropSize: 0.088,       // Damla / Serpme radius (0.025 .. 0.20)
  oxGall: 1.0,           // Öd multiplier (0.55 .. 1.55)
  fineBizWidth: 0.026,   // İnce Biz influence radius
  broadBizWidth: 0.075,  // Kalın Biz influence radius
  combTeeth: 16,         // Number of comb teeth across tray height (6 .. 30)
  combMode: 'auto',      // 'auto' | 'vertical' | 'horizontal'
  vortexRadius: 0.11,    // Bülbül Yuvası radius
  vortexDir: 1,          // 1 = CW, -1 = CCW
};

// Pointer interaction tracking
const pointer = {
  down: false,
  inside: false,
  x: -10,
  y: -10,
  lastX: 0,
  lastY: 0,
  startX: 0,
  startY: 0,
  holdTime: 0,
  sprinkleAccum: 0,
  combAxisX: 0,
  combAxisY: 1,
  combPhase: 0,
  shiftLockAxis: null, // 'x' | 'y' | null
  activePointerId: null,
};

// Mobile / touch device detection
const isMobileDevice =
  window.matchMedia('(pointer: coarse)').matches &&
  Math.min(window.screen.width, window.screen.height) <= 920;

// Initialize Core Engines
const canvas = document.getElementById('ebru-canvas');
const waveSim = new WaterWaveSim(isMobileDevice ? 120 : 160, isMobileDevice ? 84 : 112);
const engine = new EbruEngine(
  (tx, ty, strength, rad) => {
    waveSim.disturb(tx, ty, strength, rad);
  },
  { isMobile: isMobileDevice }
);
const renderer = new EbruStudioRenderer(canvas, waveSim, {
  isMobile: isMobileDevice,
  onContextRestored: () => {
    engine.dirty = true;
  },
});
const choreographer = new PresetChoreographer(engine);

// Subtle haptic pulse on Android / Capacitor (silently no-op on iOS Safari)
function triggerHaptic(ms = 6) {
  if (navigator.vibrate) {
    try { navigator.vibrate(ms); } catch { /* ignore */ }
  }
}

// ----------------------------------------------------------------------------
// UI ELEMENTS & HELPERS
// ----------------------------------------------------------------------------
const dom = {
  brandTitle: document.getElementById('brand-title'),
  brandSub: document.getElementById('brand-sub'),
  presetsNav: document.getElementById('presets-nav'),
  presetsLabel: document.getElementById('presets-label'),
  mobilePresetsBtn: document.getElementById('btn-mobile-presets'),
  mobilePresetsLabel: document.getElementById('mobile-presets-label'),
  mobileLangBtn: document.getElementById('btn-mobile-lang'),
  mobileParamsBtn: document.getElementById('btn-mobile-params'),
  paramsGroup: document.getElementById('params-group'),
  installPwaBtn: document.getElementById('btn-install-pwa'),
  studioToast: document.getElementById('studio-toast'),
  langSwitcher: document.getElementById('lang-switcher'),
  langButtons: Array.from(document.querySelectorAll('[data-lang]')),
  toolGroup: document.getElementById('tool-group'),
  bottomDock: document.getElementById('bottom-dock'),
  paletteSwatches: document.getElementById('palette-swatches'),
  paletteSelect: document.getElementById('palette-select'),
  paletteOptions: Array.from(document.querySelectorAll('[data-palette-opt]')),
  customColorInput: document.getElementById('custom-color-input'),
  customColorSwatch: document.getElementById('custom-color-swatch'),
  activeColorLabel: document.getElementById('active-color-label'),
  toolButtons: Array.from(document.querySelectorAll('[data-tool]')),
  presetButtons: Array.from(document.querySelectorAll('[data-preset]')),
  undoBtn: document.getElementById('btn-undo'),
  redoBtn: document.getElementById('btn-redo'),
  fullscreenBtn: document.getElementById('btn-fullscreen'),
  zenExitBtn: document.getElementById('btn-zen-exit'),
  zenExitLabel: document.getElementById('zen-exit-label'),
  clearBtn: document.getElementById('btn-clear'),
  clearBtnLabel: document.getElementById('clear-btn-label'),
  transferBtn: document.getElementById('btn-transfer'),
  transferBtnLabel: document.getElementById('transfer-btn-label'),
  hintText: document.getElementById('tool-hint'),
  dropCountBadge: document.getElementById('drop-count-badge'),

  // Dynamic context controls
  paramPrimaryLabel: document.getElementById('param-primary-label'),
  paramPrimarySlider: document.getElementById('param-primary-slider'),
  paramPrimaryValue: document.getElementById('param-primary-value'),
  paramSecondaryWrap: document.getElementById('param-secondary-wrap'),
  paramSecondaryLabel: document.getElementById('param-secondary-label'),
  paramSecondarySlider: document.getElementById('param-secondary-slider'),
  paramSecondaryValue: document.getElementById('param-secondary-value'),
  combModeWrap: document.getElementById('comb-mode-wrap'),
  combModeButtons: Array.from(document.querySelectorAll('[data-comb-mode]')),
  vortexDirWrap: document.getElementById('vortex-dir-wrap'),
  vortexDirBtn: document.getElementById('btn-vortex-dir'),

  // Paper transfer overlay
  transferOverlay: document.getElementById('transfer-overlay'),
  transferStatus: document.getElementById('transfer-status'),
  transferActions: document.getElementById('transfer-actions'),
  transferCaption: document.getElementById('transfer-caption'),
  btnPaperFlipX: document.getElementById('btn-paper-flip-x'),
  btnPaperFlipY: document.getElementById('btn-paper-flip-y'),
  btnPaperRotate: document.getElementById('btn-paper-rotate'),
  btnSharePng: document.getElementById('btn-share-png'),
  btnDownloadPng: document.getElementById('btn-download-png'),
  btnReturnTray: document.getElementById('btn-return-tray'),

  // Clear confirmation modal
  clearConfirmModal: document.getElementById('clear-confirm-modal'),
  clearConfirmTitle: document.getElementById('clear-confirm-title'),
  clearConfirmDesc: document.getElementById('clear-confirm-desc'),
  btnClearCancel: document.getElementById('btn-clear-cancel'),
  btnClearConfirm: document.getElementById('btn-clear-confirm'),
};

let toastTimer = null;
function showToast(msg) {
  if (!dom.studioToast) return;
  dom.studioToast.textContent = msg;
  dom.studioToast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dom.studioToast.classList.remove('show');
  }, 1150);
}

function closeMobilePopovers() {
  if (dom.presetsNav) dom.presetsNav.classList.remove('mobile-open');
  if (dom.mobilePresetsBtn) {
    dom.mobilePresetsBtn.classList.remove('open');
    dom.mobilePresetsBtn.setAttribute('aria-expanded', 'false');
  }
  if (dom.paramsGroup) dom.paramsGroup.classList.remove('mobile-open');
  if (dom.mobileParamsBtn) {
    dom.mobileParamsBtn.classList.remove('open');
    dom.mobileParamsBtn.setAttribute('aria-expanded', 'false');
  }
}

function t() {
  return TRANSLATIONS[state.lang] || TRANSLATIONS.tr;
}

function formatPercent(val) {
  const n = Math.round(val);
  return state.lang === 'tr' ? `%${n}` : `${n}%`;
}

function getCombSpacing() {
  return 1.0 / state.combTeeth;
}

function getEffectiveDropRadius() {
  return state.dropSize * state.oxGall * (state.activeColor.oxGall || 1.0);
}

function getCursorPreviewRadius() {
  switch (state.tool) {
    case TOOL.DAMLA: return getEffectiveDropRadius();
    case TOOL.SERPME: return Math.max(0.06, state.dropSize * 1.45);
    case TOOL.INCE_BIZ: return state.fineBizWidth;
    case TOOL.KALIN_BIZ: return state.broadBizWidth;
    case TOOL.TARAK: return getCombSpacing();
    case TOOL.GIRDAP: return state.vortexRadius;
    default: return 0.06;
  }
}

function updateHistoryButtons() {
  dom.undoBtn.disabled = !engine.canUndo();
  dom.redoBtn.disabled = !engine.canRedo();
}

function updateStatsBadge() {
  if (dom.dropCountBadge) {
    dom.dropCountBadge.textContent = t().dropCount(engine.drops.length);
  }
}

// ----------------------------------------------------------------------------
// LANGUAGE SWITCHING (TR / EN / NL)
// ----------------------------------------------------------------------------
function applyLanguage(lang) {
  if (!TRANSLATIONS[lang]) lang = 'tr';
  state.lang = lang;
  saveLang(lang);

  const dict = t();
  document.documentElement.lang = lang;
  document.title = dict.pageTitle;

  if (dom.brandSub) {
    const parts = dict.brandTitle.split(' ');
    dom.brandSub.textContent = parts.slice(1).join(' ');
  } else if (dom.brandTitle) {
    dom.brandTitle.textContent = dict.brandTitle;
  }
  if (dom.presetsNav) dom.presetsNav.setAttribute('aria-label', dict.presetsNavAria);
  if (dom.presetsLabel) dom.presetsLabel.textContent = dict.presetsLabel;
  if (dom.mobilePresetsLabel) dom.mobilePresetsLabel.textContent = dict.presetsLabel;
  if (dom.mobileLangBtn) dom.mobileLangBtn.textContent = lang.toUpperCase();
  if (dom.mobileParamsBtn) dom.mobileParamsBtn.title = dict.mobileSettingsTip;
  if (dom.installPwaBtn) dom.installPwaBtn.title = dict.installAppTip;
  if (dom.langSwitcher) dom.langSwitcher.setAttribute('aria-label', dict.langAria);
  if (dom.toolGroup) dom.toolGroup.setAttribute('aria-label', dict.toolsAria);
  if (dom.bottomDock) dom.bottomDock.setAttribute('aria-label', dict.dockAria);
  if (dom.paletteSelect) dom.paletteSelect.setAttribute('aria-label', dict.paletteAria);
  if (dom.customColorSwatch) dom.customColorSwatch.title = dict.customColorTip;
  if (dom.customColorInput) dom.customColorInput.setAttribute('aria-label', dict.customColorTip);

  // Active state on language buttons
  dom.langButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });

  // Preset buttons
  const presetMap = {
    battal: [dict.presetBattal, dict.presetBattalTip],
    tarakli: [dict.presetTarakli, dict.presetTarakliTip],
    bulbul: [dict.presetBulbul, dict.presetBulbulTip],
    lale: [dict.presetLale, dict.presetLaleTip],
  };
  dom.presetButtons.forEach((btn) => {
    const entry = presetMap[btn.dataset.preset];
    if (entry) {
      btn.textContent = entry[0];
      btn.title = entry[1];
    }
  });

  // Top action buttons
  dom.undoBtn.title = dict.undoTip;
  dom.redoBtn.title = dict.redoTip;
  syncFullscreenUI();
  if (dom.zenExitLabel) dom.zenExitLabel.textContent = dict.zenExitLabel;
  if (dom.zenExitBtn) dom.zenExitBtn.title = dict.zenToggleTip;
  if (dom.clearBtnLabel) dom.clearBtnLabel.textContent = dict.clear;
  dom.clearBtn.title = dict.clearTip;
  dom.transferBtn.title = dict.transferTip;
  if (dom.transferBtnLabel) dom.transferBtnLabel.textContent = dict.transfer;

  // Palette select options
  dom.paletteOptions.forEach((opt) => {
    const key = opt.dataset.paletteOpt;
    if (dict.palettes[key]) opt.textContent = dict.palettes[key];
  });

  // Tool buttons & tooltips
  const toolMap = {
    [TOOL.DAMLA]: [dict.toolDamla, dict.toolDamlaTip],
    [TOOL.SERPME]: [dict.toolSerpme, dict.toolSerpmeTip],
    [TOOL.INCE_BIZ]: [dict.toolInceBiz, dict.toolInceBizTip],
    [TOOL.KALIN_BIZ]: [dict.toolKalinBiz, dict.toolKalinBizTip],
    [TOOL.TARAK]: [dict.toolTarak, dict.toolTarakTip],
    [TOOL.GIRDAP]: [dict.toolGirdap, dict.toolGirdapTip],
  };
  dom.toolButtons.forEach((btn) => {
    const id = parseInt(btn.dataset.tool, 10);
    const entry = toolMap[id];
    if (entry) {
      const span = btn.querySelector('span');
      if (span) span.textContent = entry[0];
      btn.title = entry[1];
    }
  });

  // Comb mode buttons
  const combMap = {
    auto: dict.combAuto,
    vertical: dict.combHorizontalPass,
    horizontal: dict.combVerticalPass,
  };
  dom.combModeButtons.forEach((btn) => {
    if (combMap[btn.dataset.combMode]) {
      btn.textContent = combMap[btn.dataset.combMode];
    }
  });

  // Vortex direction button
  dom.vortexDirBtn.textContent = state.vortexDir > 0 ? dict.vortexCW : dict.vortexCCW;

  // Paper transfer overlay labels
  if (dom.transferCaption) dom.transferCaption.textContent = dict.transferCaption;
  if (dom.btnPaperFlipX) dom.btnPaperFlipX.title = dict.paperFlipXTip;
  if (dom.btnPaperFlipY) dom.btnPaperFlipY.title = dict.paperFlipYTip;
  if (dom.btnPaperRotate) dom.btnPaperRotate.title = dict.paperRotateTip;
  if (dom.btnSharePng) dom.btnSharePng.textContent = dict.sharePng;
  dom.btnDownloadPng.textContent = dict.downloadPng;
  dom.btnReturnTray.textContent = dict.returnTray;

  // Clear confirmation modal labels
  if (dom.clearConfirmTitle) dom.clearConfirmTitle.textContent = dict.clearConfirmTitle;
  if (dom.clearConfirmDesc) dom.clearConfirmDesc.textContent = dict.clearConfirmDesc;
  if (dom.btnClearCancel) dom.btnClearCancel.textContent = dict.clearConfirmCancel;
  if (dom.btnClearConfirm) dom.btnClearConfirm.textContent = dict.clearConfirmOk;

  // Refresh dynamic UI sections
  renderPalette();
  selectTool(state.tool);
  updateStatsBadge();
}

// ----------------------------------------------------------------------------
// PALETTE RENDERING
// ----------------------------------------------------------------------------
function renderPalette() {
  const palette = PALETTES[state.paletteId];
  dom.paletteSwatches.innerHTML = '';

  palette.colors.forEach((pigment) => {
    const info = getPigmentText(state.lang, pigment);
    const btn = document.createElement('button');
    btn.className = 'swatch';
    btn.type = 'button';
    btn.style.setProperty('--swatch-color', pigment.hex);
    btn.title = `${info.name} — ${info.subtitle}`;
    btn.setAttribute('aria-label', info.name);

    if (state.activeColor.id === pigment.id) {
      btn.classList.add('active');
    }

    btn.addEventListener('click', () => {
      selectColor(pigment);
    });

    dom.paletteSwatches.appendChild(btn);
  });

  updateActiveColorUI();
}

function selectColor(pigment) {
  state.activeColor = pigment;
  dom.paletteSwatches.querySelectorAll('.swatch').forEach((el, idx) => {
    const p = PALETTES[state.paletteId].colors[idx];
    el.classList.toggle('active', p && p.id === pigment.id);
  });
  dom.customColorSwatch.classList.toggle('active', pigment.id.startsWith('custom-'));
  updateActiveColorUI();
}

function updateActiveColorUI() {
  if (dom.activeColorLabel) {
    dom.activeColorLabel.textContent = getPigmentText(state.lang, state.activeColor).name;
  }
}

// ----------------------------------------------------------------------------
// TOOL SELECTION & CONTEXT-SENSITIVE SLIDERS
// ----------------------------------------------------------------------------
function selectTool(toolId) {
  state.tool = toolId;
  const dict = t();

  dom.toolButtons.forEach((btn) => {
    const tId = parseInt(btn.dataset.tool, 10);
    btn.classList.toggle('active', tId === toolId);
  });

  if (dom.hintText) {
    dom.hintText.textContent = dict.hints[toolId] || '';
  }

  // Update contextual parameter sliders
  dom.paramSecondaryWrap.classList.add('hidden');
  dom.combModeWrap.classList.add('hidden');
  dom.vortexDirWrap.classList.add('hidden');

  if (toolId === TOOL.DAMLA || toolId === TOOL.SERPME) {
    dom.paramPrimaryLabel.textContent = dict.paramDrop;
    dom.paramPrimarySlider.min = '28';
    dom.paramPrimarySlider.max = '175';
    dom.paramPrimarySlider.value = String(Math.round(state.dropSize * 1000));
    dom.paramPrimaryValue.textContent = `${Math.round(state.dropSize * 1000)}`;

    dom.paramSecondaryWrap.classList.remove('hidden');
    dom.paramSecondaryLabel.textContent = dict.paramOxGall;
    dom.paramSecondarySlider.min = '55';
    dom.paramSecondarySlider.max = '155';
    dom.paramSecondarySlider.value = String(Math.round(state.oxGall * 100));
    dom.paramSecondaryValue.textContent = formatPercent(state.oxGall * 100);
  } else if (toolId === TOOL.INCE_BIZ) {
    dom.paramPrimaryLabel.textContent = dict.paramNeedleTip;
    dom.paramPrimarySlider.min = '12';
    dom.paramPrimarySlider.max = '48';
    dom.paramPrimarySlider.value = String(Math.round(state.fineBizWidth * 1000));
    dom.paramPrimaryValue.textContent = `${Math.round(state.fineBizWidth * 1000)}`;
  } else if (toolId === TOOL.KALIN_BIZ) {
    dom.paramPrimaryLabel.textContent = dict.paramStylusWidth;
    dom.paramPrimarySlider.min = '42';
    dom.paramPrimarySlider.max = '135';
    dom.paramPrimarySlider.value = String(Math.round(state.broadBizWidth * 1000));
    dom.paramPrimaryValue.textContent = `${Math.round(state.broadBizWidth * 1000)}`;
  } else if (toolId === TOOL.TARAK) {
    dom.paramPrimaryLabel.textContent = dict.paramTeeth;
    dom.paramPrimarySlider.min = '6';
    dom.paramPrimarySlider.max = '28';
    dom.paramPrimarySlider.value = String(state.combTeeth);
    dom.paramPrimaryValue.textContent = dict.teethCount(state.combTeeth);
    dom.combModeWrap.classList.remove('hidden');
    syncCombAxisForMode();
  } else if (toolId === TOOL.GIRDAP) {
    dom.paramPrimaryLabel.textContent = dict.paramVortexRadius;
    dom.paramPrimarySlider.min = '55';
    dom.paramPrimarySlider.max = '220';
    dom.paramPrimarySlider.value = String(Math.round(state.vortexRadius * 1000));
    dom.paramPrimaryValue.textContent = `${Math.round(state.vortexRadius * 1000)}`;
    dom.vortexDirWrap.classList.remove('hidden');
  }
}

function syncCombAxisForMode() {
  const axis = getCombAxisForScreenMode(state.combMode, renderer.isPortraitTray);
  if (axis) {
    pointer.combAxisX = axis.x;
    pointer.combAxisY = axis.y;
    pointer.combPhase = 0;
  }
  dom.combModeButtons.forEach((b) => {
    b.classList.toggle('active', b.dataset.combMode === state.combMode);
  });
}

// ----------------------------------------------------------------------------
// SERPME (HORSEHAIR BRUSH SPRINKLE) HELPER
// ----------------------------------------------------------------------------
function sprinkleBurst(cx, cy, count = 4) {
  const spread = Math.max(0.08, state.dropSize * 1.9);
  const baseRad = getEffectiveDropRadius() * 0.52;
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.sqrt(Math.random()) * spread;
    const x = cx + Math.cos(ang) * dist;
    const y = cy + Math.sin(ang) * dist;
    if (x < -0.02 || x > TRAY_ASPECT + 0.02 || y < -0.02 || y > 1.02) continue;
    // Organic bimodal droplet sizes (mix of medium drops and delicate tiny specks)
    const sizeFactor = Math.random() < 0.35
      ? (0.35 + Math.random() * 0.35)
      : (0.72 + Math.random() * 0.62);
    engine.addDrop(x, y, baseRad * sizeFactor, state.activeColor, {
      tau: 0.08 + Math.random() * 0.04,
      rippleStrength: 0.55,
    });
  }
}

// ----------------------------------------------------------------------------
// MULTI-TOUCH GESTURE TRACKER (2-finger tap = Undo, 3-finger tap = Redo)
// ----------------------------------------------------------------------------
const multiTouch = {
  active: new Map(), // pointerId -> { startX, startY, time }
  maxFingers: 0,
  startTime: 0,
  movedTooFar: false,
  gestureMode: false,
  snapshotPendingUndo: false,
};

// ----------------------------------------------------------------------------
// POINTER / TOUCH EVENTS ON THE 3D EBRU TRAY
// ----------------------------------------------------------------------------
canvas.addEventListener('pointerdown', (e) => {
  if (renderer.transferState.active) return;
  if (e.button !== 0 && e.pointerType === 'mouse') return;

  // Close open mobile drawers immediately when touching the tray
  closeMobilePopovers();

  // Track multi-touch taps (2-finger Undo, 3-finger Redo)
  if (e.pointerType === 'touch') {
    const now = performance.now();
    if (multiTouch.active.size === 0) {
      multiTouch.maxFingers = 1;
      multiTouch.startTime = now;
      multiTouch.movedTooFar = false;
      multiTouch.gestureMode = false;
    }
    multiTouch.active.set(e.pointerId, { startX: e.clientX, startY: e.clientY, time: now });
    multiTouch.maxFingers = Math.max(multiTouch.maxFingers, multiTouch.active.size);

    if (multiTouch.active.size >= 2) {
      // Cancel active single-finger paint stroke & undo its initial tap cleanly
      if (pointer.down) {
        pointer.down = false;
        pointer.activePointerId = null;
        if (multiTouch.snapshotPendingUndo) {
          engine.undo();
          // Keep redo stack clean since this wasn't an intentional stroke
          engine.redoStack.length = 0;
          multiTouch.snapshotPendingUndo = false;
          updateHistoryButtons();
          updateStatsBadge();
        }
      }
      multiTouch.gestureMode = true;
      return;
    }
  }

  const pt = renderer.screenToTray(e.clientX, e.clientY);
  if (!pt) return;

  // Cancel any running auto-preset if user takes manual control
  if (choreographer.running) choreographer.cancel();

  // Only begin Drop/Serpme/Vortex if inside tray; Biz & Tarak may start just outside rim!
  const allowOutsideStart = (state.tool === TOOL.INCE_BIZ || state.tool === TOOL.KALIN_BIZ || state.tool === TOOL.TARAK);
  if (!pt.inside && !allowOutsideStart) return;

  try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  pointer.activePointerId = e.pointerId;
  pointer.down = true;
  pointer.inside = pt.inside;
  pointer.x = pt.x;
  pointer.y = pt.y;
  pointer.lastX = pt.x;
  pointer.lastY = pt.y;
  pointer.startX = pt.x;
  pointer.startY = pt.y;
  pointer.holdTime = 0;
  pointer.sprinkleAccum = 0;
  pointer.shiftLockAxis = null;

  // Apple Pencil / Stylus pressure factor
  const pressureScale =
    e.pointerType === 'pen' && e.pressure > 0 ? (0.72 + 0.58 * e.pressure) : 1.0;

  // Save Undo snapshot right before this gesture modifies the water
  engine.saveSnapshot();
  multiTouch.snapshotPendingUndo = (e.pointerType === 'touch');
  updateHistoryButtons();

  if (state.tool === TOOL.DAMLA) {
    const r = getEffectiveDropRadius() * pressureScale * (0.94 + Math.random() * 0.12);
    engine.addDrop(pt.x, pt.y, r, state.activeColor, { tau: 0.095, rippleStrength: 1.0 });
    triggerHaptic(7);
    updateStatsBadge();
  } else if (state.tool === TOOL.SERPME) {
    sprinkleBurst(pt.x, pt.y, 5);
    triggerHaptic(5);
    updateStatsBadge();
  } else if (state.tool === TOOL.GIRDAP) {
    const dir = (e.altKey || e.shiftKey) ? -state.vortexDir : state.vortexDir;
    engine.applyVortex(pt.x, pt.y, state.vortexRadius, dir * 0.22, true);
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' && multiTouch.active.has(e.pointerId)) {
    const info = multiTouch.active.get(e.pointerId);
    if (Math.hypot(e.clientX - info.startX, e.clientY - info.startY) > 18) {
      multiTouch.movedTooFar = true;
    }
    if (multiTouch.gestureMode) return;
  }

  // Ignore hover cursor updates from non-active pointers while touching
  if (e.pointerType === 'touch' && pointer.down && e.pointerId !== pointer.activePointerId) return;

  const pt = renderer.screenToTray(e.clientX, e.clientY);
  if (!pt) {
    pointer.inside = false;
    return;
  }

  let tx = pt.x;
  let ty = pt.y;
  pointer.inside = pt.inside;

  // Shift straight-line lock during Biz / Tarak strokes
  if (pointer.down && e.shiftKey &&
      (state.tool === TOOL.INCE_BIZ || state.tool === TOOL.KALIN_BIZ || state.tool === TOOL.TARAK)) {
    const adx = Math.abs(tx - pointer.startX);
    const ady = Math.abs(ty - pointer.startY);
    if (!pointer.shiftLockAxis && (adx > 0.015 || ady > 0.015)) {
      pointer.shiftLockAxis = adx >= ady ? 'x' : 'y';
    }
    if (pointer.shiftLockAxis === 'x') ty = pointer.startY;
    else if (pointer.shiftLockAxis === 'y') tx = pointer.startX;
  } else if (pointer.down && state.tool === TOOL.TARAK) {
    const portrait = renderer.isPortraitTray;
    if (state.combMode === 'vertical') {
      // Sweeping horizontally on screen
      if (portrait) tx = pointer.startX;
      else ty = pointer.startY;
    } else if (state.combMode === 'horizontal') {
      // Sweeping vertically on screen
      if (portrait) ty = pointer.startY;
      else tx = pointer.startX;
    }
  }

  pointer.x = tx;
  pointer.y = ty;

  if (!pointer.down) {
    return;
  }

  const dx = tx - pointer.lastX;
  const dy = ty - pointer.lastY;
  const dist = Math.hypot(dx, dy);
  const pressureScale =
    e.pointerType === 'pen' && e.pressure > 0 ? (0.72 + 0.58 * e.pressure) : 1.0;

  if (state.tool === TOOL.SERPME) {
    pointer.sprinkleAccum += dist;
    if (pointer.sprinkleAccum >= 0.045) {
      pointer.sprinkleAccum = 0;
      sprinkleBurst(tx, ty, 3);
      updateStatsBadge();
    }
    pointer.lastX = tx;
    pointer.lastY = ty;
  } else if (state.tool === TOOL.INCE_BIZ || state.tool === TOOL.KALIN_BIZ) {
    if (dist > 0.0018) {
      const w = (state.tool === TOOL.INCE_BIZ ? state.fineBizWidth : state.broadBizWidth) * pressureScale;
      const inertia = state.tool === TOOL.INCE_BIZ ? 0.22 : 0.36;
      engine.applyStylusStroke(pointer.lastX, pointer.lastY, tx, ty, w, { inertia, ripple: true });
      pointer.lastX = tx;
      pointer.lastY = ty;
    }
  } else if (state.tool === TOOL.TARAK) {
    if (dist > 0.0022) {
      if (state.combMode === 'auto') {
        // Smoothly orient comb bar perpendicular to stroke direction
        const targetNx = -dy / dist;
        const targetNy = dx / dist;
        // Keep consistent hemisphere so comb teeth don't flip sign mid-stroke
        const dot = targetNx * pointer.combAxisX + targetNy * pointer.combAxisY;
        const sx = dot >= 0 ? targetNx : -targetNx;
        const sy = dot >= 0 ? targetNy : -targetNy;
        const blend = Math.min(1.0, dist * 16.0);
        const nx = pointer.combAxisX * (1 - blend) + sx * blend;
        const ny = pointer.combAxisY * (1 - blend) + sy * blend;
        const len = Math.hypot(nx, ny) || 1;
        pointer.combAxisX = nx / len;
        pointer.combAxisY = ny / len;
      } else {
        syncCombAxisForMode();
      }
      engine.applyCombStroke(
        pointer.lastX, pointer.lastY, tx, ty,
        getCombSpacing(),
        pointer.combAxisX, pointer.combAxisY,
        pointer.combPhase,
        { inertia: 0.22, ripple: true }
      );
      pointer.lastX = tx;
      pointer.lastY = ty;
    }
  } else if (state.tool === TOOL.DAMLA) {
    // Allow dropping multiple drops if dragging deliberately far in Damla mode
    if (dist > getEffectiveDropRadius() * 1.45 && pt.inside) {
      const r = getEffectiveDropRadius() * (0.85 + Math.random() * 0.22);
      engine.addDrop(tx, ty, r, state.activeColor, { tau: 0.09, rippleStrength: 0.75 });
      pointer.lastX = tx;
      pointer.lastY = ty;
      updateStatsBadge();
    }
  } else if (state.tool === TOOL.GIRDAP) {
    pointer.lastX = tx;
    pointer.lastY = ty;
  }
});

function releasePointer(e) {
  if (e && e.pointerType === 'touch' && multiTouch.active.has(e.pointerId)) {
    multiTouch.active.delete(e.pointerId);
    if (multiTouch.active.size === 0) {
      const elapsed = performance.now() - multiTouch.startTime;
      if (multiTouch.gestureMode && !multiTouch.movedTooFar && elapsed < 320) {
        if (multiTouch.maxFingers === 2 && engine.undo()) {
          triggerHaptic(10);
          showToast(t().toastUndone);
          updateHistoryButtons();
          updateStatsBadge();
        } else if (multiTouch.maxFingers >= 3 && engine.redo()) {
          triggerHaptic(10);
          showToast(t().toastRedone);
          updateHistoryButtons();
          updateStatsBadge();
        }
      }
      multiTouch.gestureMode = false;
      multiTouch.snapshotPendingUndo = false;
      multiTouch.maxFingers = 0;
    }
  }

  if (!pointer.down) return;
  if (pointer.activePointerId !== null && e && e.pointerId !== pointer.activePointerId) return;
  pointer.down = false;
  pointer.activePointerId = null;
  pointer.shiftLockAxis = null;
  multiTouch.snapshotPendingUndo = false;
  // Hide touch hover cursor cleanly when lifting finger
  if (e && e.pointerType === 'touch') {
    pointer.inside = false;
  }
  updateHistoryButtons();
  updateStatsBadge();
}

canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);
canvas.addEventListener('pointerleave', () => {
  if (!pointer.down) pointer.inside = false;
});

// ----------------------------------------------------------------------------
// UI EVENT WIRING
// ----------------------------------------------------------------------------
dom.langButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    applyLanguage(btn.dataset.lang);
  });
});

if (dom.mobileLangBtn) {
  dom.mobileLangBtn.addEventListener('click', () => {
    const idx = SUPPORTED_LANGS.indexOf(state.lang);
    const nextLang = SUPPORTED_LANGS[(idx + 1) % SUPPORTED_LANGS.length];
    applyLanguage(nextLang);
    triggerHaptic(5);
  });
}

if (dom.mobilePresetsBtn) {
  dom.mobilePresetsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = dom.presetsNav.classList.toggle('mobile-open');
    dom.mobilePresetsBtn.classList.toggle('open', isOpen);
    dom.mobilePresetsBtn.setAttribute('aria-expanded', String(isOpen));
    if (isOpen && dom.paramsGroup) {
      dom.paramsGroup.classList.remove('mobile-open');
      if (dom.mobileParamsBtn) dom.mobileParamsBtn.classList.remove('open');
    }
  });
}

if (dom.mobileParamsBtn) {
  dom.mobileParamsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = dom.paramsGroup.classList.toggle('mobile-open');
    dom.mobileParamsBtn.classList.toggle('open', isOpen);
    dom.mobileParamsBtn.setAttribute('aria-expanded', String(isOpen));
    if (isOpen && dom.presetsNav) {
      dom.presetsNav.classList.remove('mobile-open');
      if (dom.mobilePresetsBtn) dom.mobilePresetsBtn.classList.remove('open');
    }
  });
}

dom.paletteSelect.addEventListener('change', (e) => {
  state.paletteId = e.target.value;
  state.activeColor = PALETTES[state.paletteId].colors[0];
  renderPalette();
});

dom.customColorInput.addEventListener('input', (e) => {
  const custom = createCustomPigment(e.target.value);
  dom.customColorSwatch.style.setProperty('--swatch-color', custom.hex);
  selectColor(custom);
});

dom.toolButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const nextTool = parseInt(btn.dataset.tool, 10);
    // On mobile, tapping the already-active tool toggles its parameter drawer!
    if (window.innerWidth <= 768 && nextTool === state.tool && dom.paramsGroup) {
      const isOpen = dom.paramsGroup.classList.toggle('mobile-open');
      if (dom.mobileParamsBtn) {
        dom.mobileParamsBtn.classList.toggle('open', isOpen);
        dom.mobileParamsBtn.setAttribute('aria-expanded', String(isOpen));
      }
      return;
    }
    selectTool(nextTool);
    triggerHaptic(4);
  });
});

dom.paramPrimarySlider.addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  if (state.tool === TOOL.DAMLA || state.tool === TOOL.SERPME) {
    state.dropSize = val / 1000;
    dom.paramPrimaryValue.textContent = `${Math.round(val)}`;
  } else if (state.tool === TOOL.INCE_BIZ) {
    state.fineBizWidth = val / 1000;
    dom.paramPrimaryValue.textContent = `${Math.round(val)}`;
  } else if (state.tool === TOOL.KALIN_BIZ) {
    state.broadBizWidth = val / 1000;
    dom.paramPrimaryValue.textContent = `${Math.round(val)}`;
  } else if (state.tool === TOOL.TARAK) {
    state.combTeeth = Math.round(val);
    dom.paramPrimaryValue.textContent = t().teethCount(state.combTeeth);
  } else if (state.tool === TOOL.GIRDAP) {
    state.vortexRadius = val / 1000;
    dom.paramPrimaryValue.textContent = `${Math.round(val)}`;
  }
});

dom.paramSecondarySlider.addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  state.oxGall = val / 100;
  dom.paramSecondaryValue.textContent = formatPercent(val);
});

dom.combModeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.combMode = btn.dataset.combMode;
    syncCombAxisForMode();
  });
});

dom.vortexDirBtn.addEventListener('click', () => {
  state.vortexDir *= -1;
  dom.vortexDirBtn.textContent = state.vortexDir > 0 ? t().vortexCW : t().vortexCCW;
});

dom.undoBtn.addEventListener('click', () => {
  choreographer.cancel();
  engine.undo();
  updateHistoryButtons();
  updateStatsBadge();
});

dom.redoBtn.addEventListener('click', () => {
  choreographer.cancel();
  engine.redo();
  updateHistoryButtons();
  updateStatsBadge();
});

// ----------------------------------------------------------------------------
// FULLSCREEN & DISTRACTION-FREE ZEN MODE
// Uses native Fullscreen API when available, plus edge-to-edge Zen fallback
// on iOS Safari (or anytime via H key!).
// ----------------------------------------------------------------------------
function isNativeFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

function isZenMode() {
  return document.body.classList.contains('zen-mode');
}

function setZenMode(enabled) {
  closeMobilePopovers();
  document.body.classList.toggle('zen-mode', enabled);
  if (dom.zenExitBtn) dom.zenExitBtn.classList.toggle('hidden', !enabled);
  syncFullscreenUI();
  renderer.resize();
}

function syncFullscreenUI() {
  const active = isNativeFullscreen() || isZenMode();
  if (!dom.fullscreenBtn) return;
  dom.fullscreenBtn.classList.toggle('active', active);
  dom.fullscreenBtn.setAttribute('aria-pressed', String(active));
  dom.fullscreenBtn.title = active ? t().fullscreenExitTip : t().fullscreenEnterTip;
  const enterIcon = dom.fullscreenBtn.querySelector('.icon-fs-enter');
  const exitIcon = dom.fullscreenBtn.querySelector('.icon-fs-exit');
  if (enterIcon) enterIcon.classList.toggle('hidden', active);
  if (exitIcon) exitIcon.classList.toggle('hidden', !active);
}

async function toggleFullscreen() {
  closeMobilePopovers();
  const root = document.documentElement;
  const reqFs = root.requestFullscreen || root.webkitRequestFullscreen;
  const exitFs = document.exitFullscreen || document.webkitExitFullscreen;

  if (isNativeFullscreen()) {
    try { await exitFs.call(document); } catch { /* ignore */ }
    if (isZenMode()) setZenMode(false);
    return;
  }

  if (isZenMode()) {
    setZenMode(false);
    return;
  }

  if (reqFs) {
    try {
      await reqFs.call(root);
      syncFullscreenUI();
      setTimeout(() => renderer.resize(), 80);
      return;
    } catch {
      // Fallback to edge-to-edge Zen fullscreen (e.g., restricted iframe / iOS Safari)
    }
  }
  setZenMode(true);
}

if (dom.fullscreenBtn) {
  dom.fullscreenBtn.addEventListener('click', () => {
    toggleFullscreen();
    triggerHaptic(5);
  });
}

if (dom.zenExitBtn) {
  dom.zenExitBtn.addEventListener('click', () => {
    if (isNativeFullscreen()) {
      const exitFs = document.exitFullscreen || document.webkitExitFullscreen;
      if (exitFs) {
        try { exitFs.call(document); } catch { /* ignore */ }
      }
    }
    setZenMode(false);
  });
}

document.addEventListener('fullscreenchange', () => {
  if (!isNativeFullscreen() && isZenMode()) {
    setZenMode(false);
  } else {
    syncFullscreenUI();
    renderer.resize();
  }
});
document.addEventListener('webkitfullscreenchange', () => {
  syncFullscreenUI();
  renderer.resize();
});

function openClearConfirmModal() {
  closeMobilePopovers();
  if (!dom.clearConfirmModal) {
    performClearTray();
    return;
  }
  dom.clearConfirmModal.classList.remove('hidden');
  if (dom.btnClearCancel) dom.btnClearCancel.focus();
}

function closeClearConfirmModal() {
  if (dom.clearConfirmModal) dom.clearConfirmModal.classList.add('hidden');
}

function performClearTray() {
  closeClearConfirmModal();
  choreographer.cancel();
  engine.clear(true);
  waveSim.clear();
  triggerHaptic(8);
  updateHistoryButtons();
  updateStatsBadge();
}

dom.clearBtn.addEventListener('click', () => {
  // Skip confirmation if the tray is already completely empty
  if (engine.drops.length === 0 && !choreographer.running) return;
  openClearConfirmModal();
});

if (dom.btnClearCancel) {
  dom.btnClearCancel.addEventListener('click', closeClearConfirmModal);
}

if (dom.btnClearConfirm) {
  dom.btnClearConfirm.addEventListener('click', performClearTray);
}

if (dom.clearConfirmModal) {
  dom.clearConfirmModal.addEventListener('click', (e) => {
    if (e.target === dom.clearConfirmModal) closeClearConfirmModal();
  });
}

// Presets (Live animated physics demos!)
dom.presetButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    closeMobilePopovers();
    if (renderer.transferState.active) closePaperTransferUI();
    const preset = btn.dataset.preset;
    const colors = PALETTES[state.paletteId].colors;
    const done = () => {
      updateHistoryButtons();
      updateStatsBadge();
    };
    if (preset === 'battal') choreographer.runBattal(colors, done);
    else if (preset === 'tarakli') choreographer.runTarakli(colors, done);
    else if (preset === 'bulbul') choreographer.runBulbulYuvasi(colors, done);
    else if (preset === 'lale') choreographer.runLale(colors, done, renderer.isPortraitTray);
    updateHistoryButtons();
  });
});

// 3D Paper Transfer ("Kağıda Al")
function openPaperTransferUI() {
  closeMobilePopovers();
  choreographer.cancel();
  document.body.classList.add('transfer-mode');
  dom.transferOverlay.classList.remove('hidden');
  dom.transferActions.classList.add('hidden');
  dom.transferStatus.classList.remove('hidden');
  dom.transferStatus.textContent = t().transferLaying;

  // Show native Share button when device supports file sharing (iOS Safari / Android Chrome)
  if (dom.btnSharePng) {
    const canWebShare = typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
    dom.btnSharePng.classList.toggle('hidden', !canWebShare);
  }

  setTimeout(() => {
    if (renderer.transferState.phase === 'animating') {
      dom.transferStatus.textContent = t().transferAbsorbing;
    }
  }, 850);

  setTimeout(() => {
    if (renderer.transferState.phase === 'animating') {
      dom.transferStatus.textContent = t().transferPeeling;
    }
  }, 1680);

  renderer.startPaperTransfer(() => {
    paperUiFlags.flipX = false;
    paperUiFlags.flipY = false;
    syncPaperTransformButtons();
    dom.transferStatus.classList.add('hidden');
    dom.transferActions.classList.remove('hidden');
  });
}

function closePaperTransferUI() {
  renderer.closePaperTransfer();
  document.body.classList.remove('transfer-mode');
  dom.transferOverlay.classList.add('hidden');
  renderer.resize();
}

dom.transferBtn.addEventListener('click', openPaperTransferUI);
dom.btnReturnTray.addEventListener('click', closePaperTransferUI);

const paperUiFlags = { flipX: false, flipY: false };

function syncPaperTransformButtons() {
  const tf = renderer.paperTransform;
  if (dom.btnPaperFlipX) dom.btnPaperFlipX.classList.toggle('active', paperUiFlags.flipX);
  if (dom.btnPaperFlipY) dom.btnPaperFlipY.classList.toggle('active', paperUiFlags.flipY);
  if (dom.btnPaperRotate) dom.btnPaperRotate.classList.toggle('active', tf.rotateTurns !== 0);
}

if (dom.btnPaperFlipX) {
  dom.btnPaperFlipX.addEventListener('click', () => {
    renderer.flipPaperHorizontal();
    paperUiFlags.flipX = !paperUiFlags.flipX;
    syncPaperTransformButtons();
    triggerHaptic(5);
  });
}

if (dom.btnPaperFlipY) {
  dom.btnPaperFlipY.addEventListener('click', () => {
    renderer.flipPaperVertical();
    paperUiFlags.flipY = !paperUiFlags.flipY;
    syncPaperTransformButtons();
    triggerHaptic(5);
  });
}

if (dom.btnPaperRotate) {
  dom.btnPaperRotate.addEventListener('click', () => {
    renderer.rotatePaperCW();
    syncPaperTransformButtons();
    triggerHaptic(6);
  });
}

dom.btnDownloadPng.addEventListener('click', () => {
  renderer.exportHighResPNG(engine, t().exportPrefix);
});

if (dom.btnSharePng) {
  dom.btnSharePng.addEventListener('click', async () => {
    try {
      const shared = await renderer.shareHighResPNG(engine, t().exportPrefix, t().brandTitle);
      if (!shared) renderer.exportHighResPNG(engine, t().exportPrefix);
    } catch (err) {
      // Ignore user cancel (AbortError), otherwise fallback to PNG download
      if (err && err.name !== 'AbortError') {
        renderer.exportHighResPNG(engine, t().exportPrefix);
      }
    }
  });
}

// Keyboard shortcuts
let altHeld = false;
window.addEventListener('keydown', (e) => {
  if (e.key === 'Alt') altHeld = true;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    choreographer.cancel();
    if (e.shiftKey) engine.redo();
    else engine.undo();
    updateHistoryButtons();
    updateStatsBadge();
    return;
  }

  if (e.key === 'Escape') {
    if (dom.clearConfirmModal && !dom.clearConfirmModal.classList.contains('hidden')) {
      closeClearConfirmModal();
      return;
    }
    if (renderer.transferState.active) {
      closePaperTransferUI();
      return;
    }
    if (isZenMode()) {
      setZenMode(false);
      return;
    }
  }

  if (e.key.toLowerCase() === 'f' && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    toggleFullscreen();
    return;
  }

  if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    setZenMode(!isZenMode());
    return;
  }

  // Number shortcuts 1-6 for tools
  if (e.key >= '1' && e.key <= '6') {
    selectTool(parseInt(e.key, 10) - 1);
  }
});

window.addEventListener('keyup', (e) => {
  if (e.key === 'Alt') altHeld = false;
});

window.addEventListener('resize', () => {
  renderer.resize();
  syncCombAxisForMode();
});

window.addEventListener('orientationchange', () => {
  setTimeout(() => {
    renderer.resize();
    syncCombAxisForMode();
  }, 120);
});

// ----------------------------------------------------------------------------
// PWA SERVICE WORKER REGISTRATION & INSTALL PROMPT
// ----------------------------------------------------------------------------
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (dom.installPwaBtn) dom.installPwaBtn.classList.remove('hidden');
});

if (dom.installPwaBtn) {
  dom.installPwaBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    try { await deferredInstallPrompt.userChoice; } catch { /* ignore */ }
    deferredInstallPrompt = null;
    dom.installPwaBtn.classList.add('hidden');
  });
}

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// ----------------------------------------------------------------------------
// MAIN 60 FPS ANIMATION LOOP
// ----------------------------------------------------------------------------
let lastTimestamp = performance.now();
let elapsedSec = 0;

function tick(now) {
  const dt = Math.min(0.033, Math.max(0.001, (now - lastTimestamp) / 1000));
  lastTimestamp = now;
  elapsedSec += dt;

  // 1. Hold-interaction continuous effects (grow drop / continuous vortex spin)
  if (pointer.down && !renderer.transferState.active) {
    pointer.holdTime += dt;
    if (state.tool === TOOL.DAMLA && pointer.holdTime > 0.14 && pointer.inside) {
      // Holding gently feeds more paint into the drop like holding the brush on kitre
      engine.growLatestDrop(pointer.x, pointer.y, 0.032 * Math.sqrt(dt * 20), state.activeColor);
    } else if (state.tool === TOOL.GIRDAP) {
      const dir = altHeld ? -state.vortexDir : state.vortexDir;
      engine.applyVortex(pointer.x, pointer.y, state.vortexRadius, dir * dt * 2.4, Math.random() < 0.15);
    }
  }

  // 2. Step animated preset choreographer
  if (choreographer.running) {
    choreographer.step(dt);
    updateStatsBadge();
  }

  // 3. Step exact incompressible fluid physics & damped kitre water waves
  engine.step(dt);
  waveSim.step();

  // 4. Update projected tool cursor on the water surface
  renderer.updateCursor(
    state.tool,
    pointer,
    getCursorPreviewRadius(),
    pointer.combAxisX,
    pointer.combAxisY,
    pointer.combPhase,
    pointer.inside || pointer.down
  );

  // 5. Render 4x MSAA pigment layer + Three.js 3D studio scene
  renderer.render(engine, dt, elapsedSec);

  requestAnimationFrame(tick);
}

// ----------------------------------------------------------------------------
// BOOTSTRAP STUDIO WITH A LIVE OPENING BATTAL BLOOM
// ----------------------------------------------------------------------------
applyLanguage(state.lang);
syncCombAxisForMode();
updateHistoryButtons();

// Re-measure DOM top/bottom bars once styles & fonts settle for exact mobile framing
requestAnimationFrame(() => {
  renderer.resize();
  syncCombAxisForMode();
});

// Start with a welcoming live Battal bloom so the user immediately sees authentic physics!
choreographer.runBattal(PALETTES.klasik.colors, () => {
  engine.undoStack.length = 0; // Fresh undo baseline after opening bloom
  updateHistoryButtons();
  updateStatsBadge();
});

requestAnimationFrame(tick);
