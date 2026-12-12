// ============================================================================
// THREE.JS + WEBGL2 4x MSAA STENCIL POLYGON RENDERER & 3D EBRU STUDIO SCENE
// - Zero-triangulation GPU stencil-fan rendering (razor-sharp vector curves!)
// - Hardware 4x MSAA anti-aliasing resolved into Three.js ExternalTexture
// - Real-time transient kitre water ripple reflections & subtle handmade paper grain
// - Crafted Anatolian walnut & brass 3D Ebru tray (Tekne)
// - Interactive 3D Paper Transfer ("Kağıda Al") animation & 2K PNG export
// ============================================================================
import * as THREE from 'three';
import { TRAY_ASPECT } from './physics.js';
import { KITRE_BG } from './palettes.js';
import {
  createDefaultPaperTransform,
  applyScreenFlipX,
  applyScreenFlipY,
  applyScreenRotateCW,
  getExportDimensions,
  exportPixelToGLTexel,
} from './orientation.js';

// Internal pigment texture resolution (2K desktop, crisp 1.5K mobile for smooth 60fps & battery)
const DESKTOP_TEX_H = 1440;
const MOBILE_TEX_H = 1024;

// 3D Scene tray dimensions (world units: 1.0 = tray height)
const TRAY_H = 1.0;
const TRAY_W = TRAY_ASPECT;

// ----------------------------------------------------------------------------
// RAW WEBGL2 SHADERS FOR 4x MSAA STENCIL-FAN PIGMENT PASS
// ----------------------------------------------------------------------------
const STENCIL_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
uniform float uAspect;
void main() {
  vec2 ndc = vec2((aPos.x / uAspect) * 2.0 - 1.0, aPos.y * 2.0 - 1.0);
  gl_Position = vec4(ndc, 0.0, 1.0);
}
`;

const STENCIL_FS = `#version 300 es
precision mediump float;
out vec4 fragColor;
void main() {
  fragColor = vec4(1.0);
}
`;

const FILL_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aQuad; // [0,1] x [0,1]
uniform vec4 uBounds; // minX, minY, maxX, maxY in tray coords
uniform float uAspect;
out vec2 vTrayPos;
void main() {
  vec2 pos = mix(uBounds.xy, uBounds.zw, aQuad);
  vTrayPos = pos;
  vec2 ndc = vec2((pos.x / uAspect) * 2.0 - 1.0, pos.y * 2.0 - 1.0);
  gl_Position = vec4(ndc, 0.0, 1.0);
}
`;

const FILL_FS = `#version 300 es
precision highp float;
in vec2 vTrayPos;
uniform vec3 uColor;
uniform float uOpacity;
uniform float uSeed;
uniform float uGrain;
out vec4 fragColor;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

void main() {
  // Ultra-subtle mineral earth pigment micro-grain (velvety flat matte, zero plastic sheen)
  float g = (hash21(floor(vTrayPos * 920.0) + uSeed) - 0.5) * uGrain;
  vec3 col = clamp(uColor + vec3(g, g * 0.96, g * 0.90), 0.0, 1.0);
  fragColor = vec4(col, uOpacity);
}
`;

// ----------------------------------------------------------------------------
// THREE.JS LIQUID SURFACE SHADER (Kitre Water + Paper Tooth + Tool Cursor)
// ----------------------------------------------------------------------------
const LIQUID_VS = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const LIQUID_FS = `
precision highp float;
varying vec2 vUv;

uniform sampler2D uPigmentTex;
uniform sampler2D uWaveTex;
uniform vec2 uTexelSize;
uniform float uAspect;
uniform float uWaveEnergy;

// Interactive cursor overlay
uniform int uToolType;       // 0=damla, 1=serpme, 2=ince-biz, 3=kalin-biz, 4=tarak, 5=girdap
uniform vec2 uCursorPos;     // tray coords [0..aspect, 0..1], (-10,-10) if hidden
uniform float uCursorRadius; // preview radius or spacing
uniform vec2 uCombAxis;      // comb bar unit axis
uniform float uCombPhase;
uniform float uCursorVisible;
uniform float uTime;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  vec2 waveSample = texture2D(uWaveTex, vUv).rg * 2.0 - 1.0;

  // Delicate physical light refraction ONLY during active water ripples
  vec2 refractUv = clamp(vUv + waveSample * 0.0022 * clamp(uWaveEnergy * 6.0, 0.0, 1.0), 0.0005, 0.9995);

  vec3 col = texture2D(uPigmentTex, refractUv).rgb;

  // Ultra-subtle tactile organic paper/kitre micro-grain (warm handmade feel, never muddy)
  vec2 pCoord = vec2(vUv.x * uAspect, vUv.y);
  float fineGrain = (hash(floor(pCoord * 1150.0)) - 0.5) * 0.014;
  float fiberX = (valueNoise(vec2(pCoord.x * 160.0, pCoord.y * 28.0)) - 0.5) * 0.012;
  float fiberY = (valueNoise(vec2(pCoord.x * 26.0, pCoord.y * 155.0)) - 0.5) * 0.010;
  col += vec3(fineGrain + fiberX + fiberY) * vec3(1.0, 0.97, 0.92);

  // Subtle transient water surface ripple reflection (fades to 0.0 when water is calm!)
  if (uWaveEnergy > 0.0002) {
    vec3 normal = normalize(vec3(-waveSample.x * 0.55, -waveSample.y * 0.55, 1.0));
    vec3 lightDir = normalize(vec3(-0.35, 0.45, 0.82));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);
    vec3 halfVec = normalize(lightDir + viewDir);
    float spec = pow(max(dot(normal, halfVec), 0.0), 42.0);
    float rippleMask = smoothstep(0.004, 0.075, length(waveSample));
    // Soft warm skylight shimmer strictly on active waves
    col += vec3(1.0, 0.985, 0.95) * spec * rippleMask * 0.24;
    // Gentle trough shadow on opposite side of wave
    float trough = clamp(-dot(waveSample, lightDir.xy), -0.3, 0.3);
    col *= (1.0 - trough * 0.08 * rippleMask);
  }

  // Authentic water meniscus shadow right along the inner wooden/brass tray walls
  float edgeX = min(vUv.x * uAspect, (1.0 - vUv.x) * uAspect);
  float edgeY = min(vUv.y, 1.0 - vUv.y);
  float edgeDist = min(edgeX, edgeY);
  float meniscus = smoothstep(0.0, 0.024, edgeDist);
  col *= mix(0.84, 1.0, meniscus);
  // Subtle delicate meniscus highlight line 3px inside the wall
  float meniscusLine = exp(-pow((edgeDist - 0.0055) / 0.0022, 2.0)) * 0.06;
  col += vec3(1.0, 0.98, 0.94) * meniscusLine;

  // Interactive Tool Cursor Overlay projected right onto the water surface
  if (uCursorVisible > 0.5) {
    vec2 d = pCoord - uCursorPos;
    float dist = length(d);

    if (uToolType == 0 || uToolType == 1) {
      // Damla / Serpme: delicate subtle spread preview ring
      float ring = abs(dist - uCursorRadius);
      float ringAlpha = (1.0 - smoothstep(0.0010, 0.0026, ring)) * 0.42;
      float dotAlpha = (1.0 - smoothstep(0.0018, 0.0032, dist)) * 0.48;
      // Dashed feel for Serpme
      if (uToolType == 1) {
        float ang = atan(d.y, d.x);
        float dash = smoothstep(-0.1, 0.1, sin(ang * 14.0));
        ringAlpha *= (0.35 + 0.65 * dash);
      }
      vec3 cursorCol = vec3(0.24, 0.18, 0.12);
      vec3 haloCol = vec3(0.99, 0.97, 0.93);
      float halo = (1.0 - smoothstep(0.0022, 0.0048, ring)) * 0.30;
      col = mix(col, haloCol, halo);
      col = mix(col, cursorCol, max(ringAlpha, dotAlpha));
    } else if (uToolType == 2 || uToolType == 3) {
      // İnce Biz / Kalın Biz: brass needle tip + influence halo
      float tip = 1.0 - smoothstep(0.0025, 0.0050, dist);
      float haloRing = 1.0 - smoothstep(0.0012, 0.0030, abs(dist - uCursorRadius * 0.85));
      col = mix(col, vec3(0.98, 0.95, 0.88), haloRing * 0.45);
      col = mix(col, vec3(0.76, 0.56, 0.24), tip * 0.95);
    } else if (uToolType == 4) {
      // Tarak (Comb): show actual brass teeth pins along the comb bar!
      vec2 barPerp = vec2(uCombAxis.y, -uCombAxis.x);
      float perpDist = abs(dot(d, barPerp));
      // Subtle wooden comb bar guide line
      float barLine = (1.0 - smoothstep(0.0010, 0.0028, perpDist)) * 0.30;
      col = mix(col, vec3(0.22, 0.16, 0.11), barLine);

      // Periodic brass pins spaced by uCursorRadius (= tooth spacing)
      float uAlong = dot(pCoord, uCombAxis) - uCombPhase;
      float nearestTooth = floor(uAlong / uCursorRadius + 0.5) * uCursorRadius + uCombPhase;
      float curBarU = dot(uCursorPos, uCombAxis);
      vec2 toothPos = uCursorPos + (nearestTooth - curBarU) * uCombAxis;
      float pinDist = length(pCoord - toothPos);
      float pinOuter = 1.0 - smoothstep(0.0040, 0.0062, pinDist);
      float pinInner = 1.0 - smoothstep(0.0022, 0.0040, pinDist);
      col = mix(col, vec3(0.98, 0.96, 0.90), pinOuter * 0.65);
      col = mix(col, vec3(0.76, 0.54, 0.20), pinInner * 0.95);
    } else if (uToolType == 5) {
      // Girdap (Vortex): delicate animated spiral ring
      float ring = abs(dist - uCursorRadius);
      float ang = atan(d.y, d.x) + uTime * 2.2;
      float arc = smoothstep(-0.15, 0.15, sin(ang * 4.0));
      float ringAlpha = (1.0 - smoothstep(0.0012, 0.0032, ring)) * (0.25 + 0.55 * arc);
      float dotAlpha = (1.0 - smoothstep(0.003, 0.005, dist)) * 0.85;
      col = mix(col, vec3(0.98, 0.96, 0.92), ringAlpha * 0.45);
      col = mix(col, vec3(0.20, 0.16, 0.12), max(ringAlpha * 0.75, dotAlpha));
    }
  }

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

// ----------------------------------------------------------------------------
// THREE.JS 3D PAPER TRANSFER SHADER ("Kağıda Al" — Lay, Absorb, Peel in 3D!)
// ----------------------------------------------------------------------------
const PAPER_VS = `
uniform float uPhase1Lay;    // 0 -> 1: sheet descends & curls smoothly onto kitre
uniform float uPhase3Peel;   // 0 -> 1: sheet peels off right edge & presents to camera
uniform float uPortrait;     // 0.0 = landscape (0°), 1.0 = portrait (+90° CCW)
varying vec2 vUv;
varying float vLightFactor;

void main() {
  vUv = uv;
  vec3 pos = position;

  // Screen horizontal coordinate [0=left..1=right] accounting for 90° portrait tray rotation
  float screenX = mix(uv.x, 1.0 - uv.y, uPortrait);

  // Approximate local slope for gentle 3D studio paper shading
  float slopeX = 0.0;

  // Phase 1: Lower sheet onto tray from right to left with physical arc
  if (uPhase1Lay < 1.0) {
    float p = uPhase1Lay;
    float contact = smoothstep(0.0, 1.0, (p * 1.45) - (1.0 - screenX) * 0.45);
    float lift = (1.0 - contact);
    float height = lift * lift * 0.34 + (1.0 - p) * 0.12;
    pos.z += height;
    if (uPortrait > 0.5) {
      pos.y += lift * lift * 0.06;
    } else {
      pos.x -= lift * lift * 0.06;
    }
    slopeX -= lift * 0.45;
  }

  // Phase 3: Peel gracefully off the tray and float gently toward viewer
  if (uPhase3Peel > 0.0) {
    float p = uPhase3Peel;
    float peelWave = smoothstep(0.0, 0.65, p);
    float flatten = smoothstep(0.55, 1.0, p);

    float edgeLift = smoothstep(0.0, 1.0, (peelWave * 1.65) - (1.0 - screenX) * 0.65);
    float curlArch = sin(edgeLift * 3.14159265) * (1.0 - flatten) * 0.14;
    float baseLift = mix(edgeLift * 0.24, 0.28, flatten);
    pos.z += baseLift + curlArch;

    pos.z += sin(screenX * 3.14159265) * 0.015 * flatten;
    slopeX += cos(edgeLift * 3.14159265) * (1.0 - flatten) * 0.42;
  }

  // Soft studio skylight shading on curved paper
  vec3 n = normalize(vec3(slopeX, 0.0, 1.0));
  vec3 l = normalize(vec3(-0.32, 0.38, 0.86));
  vLightFactor = 0.86 + 0.16 * max(dot(n, l), 0.0);

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const PAPER_FS = `
precision highp float;
varying vec2 vUv;
varying float vLightFactor;

uniform sampler2D uPigmentTex;
uniform vec2 uTexelSize;
uniform float uSoak;     // 0 = dry cream paper, 1 = fully absorbed Ebru print
uniform float uAlpha;    // overall opacity fade-in
uniform float uPortrait; // 0.0 = landscape, 1.0 = portrait (+90° CCW)
uniform float uFlipX;    // 1.0 = horizontally mirrored (real Ebru default), 0.0 = un-mirrored
uniform float uFlipY;    // 1.0 = vertically flipped, 0.0 = upright

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  // Exact D4 mirror/flip matching computePaperMirrorUV in src/orientation.js
  // Landscape (0°): u = horizontal (uFlipX), v = vertical (uFlipY)
  // Portrait (+90° CCW): v = horizontal (uFlipX), u = vertical (uFlipY)
  vec2 mirroredUv = uPortrait > 0.5
    ? vec2(mix(vUv.x, 1.0 - vUv.x, uFlipY), mix(vUv.y, 1.0 - vUv.y, uFlipX))
    : vec2(mix(vUv.x, 1.0 - vUv.x, uFlipX), mix(vUv.y, 1.0 - vUv.y, uFlipY));

  // Subtle capillary ink absorption micro-blur (0.65 texel soft cotton bleed)
  vec2 px = uTexelSize * 0.85;
  vec3 c0 = texture2D(uPigmentTex, mirroredUv).rgb;
  vec3 c1 = texture2D(uPigmentTex, mirroredUv + vec2(px.x, 0.0)).rgb;
  vec3 c2 = texture2D(uPigmentTex, mirroredUv - vec2(px.x, 0.0)).rgb;
  vec3 c3 = texture2D(uPigmentTex, mirroredUv + vec2(0.0, px.y)).rgb;
  vec3 c4 = texture2D(uPigmentTex, mirroredUv - vec2(0.0, px.y)).rgb;
  vec3 absorbedInk = c0 * 0.52 + (c1 + c2 + c3 + c4) * 0.12;

  // Handmade cotton ahar paper texture
  vec2 p = vec2(vUv.x * 1.42, vUv.y);
  float grain = (hash(floor(p * 900.0)) - 0.5) * 0.028;
  float fiber1 = (noise(vec2(p.x * 110.0, p.y * 22.0)) - 0.5) * 0.024;
  float fiber2 = (noise(vec2(p.x * 24.0, p.y * 120.0)) - 0.5) * 0.020;
  float cottonCloud = (noise(p * 14.0) - 0.5) * 0.018;
  vec3 dryPaper = vec3(0.956, 0.934, 0.892) + vec3(grain + fiber1 + fiber2 + cottonCloud);

  // Organic capillary soak mask (ink seeps through cotton fibers unevenly during soak!)
  float soakNoise = noise(p * 9.0) * 0.25 + noise(p * 26.0) * 0.12;
  float soakMask = smoothstep(soakNoise - 0.12, soakNoise + 0.28, uSoak * 1.25);

  // Multiply paper tooth gently into absorbed ink
  vec3 printedInk = absorbedInk * (0.985 + (grain + fiber1 + fiber2) * 1.2);
  // Crisp handmade paper deckle margin (thin warm border at edges of sheet)
  float bx = min(vUv.x, 1.0 - vUv.x);
  float by = min(vUv.y, 1.0 - vUv.y);
  float marginMask = smoothstep(0.012, 0.018, min(bx * 1.42, by));

  vec3 finalCol = mix(dryPaper, printedInk, soakMask * marginMask);
  finalCol *= vLightFactor;

  gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), uAlpha);
}
`;

// ----------------------------------------------------------------------------
// HELPER: COMPILE WEBGL2 PROGRAM
// ----------------------------------------------------------------------------
function compileProgram(gl, vsSrc, fsSrc) {
  const vs = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(vs, vsSrc);
  gl.compileShader(vs);
  if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) {
    throw new Error('VS compile error: ' + gl.getShaderInfoLog(vs));
  }

  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(fs, fsSrc);
  gl.compileShader(fs);
  if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
    throw new Error('FS compile error: ' + gl.getShaderInfoLog(fs));
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error('Program link error: ' + gl.getProgramInfoLog(prog));
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return prog;
}

export class EbruStudioRenderer {
  constructor(canvas, waveSim, options = {}) {
    this.canvas = canvas;
    this.waveSim = waveSim;
    this.isMobile = Boolean(options.isMobile);
    this.isPortraitTray = false;
    this.contextLost = false;

    const texH = this.isMobile ? MOBILE_TEX_H : DESKTOP_TEX_H;
    this.texH = texH;
    this.texW = Math.round(texH * TRAY_ASPECT);

    // 1. Initialize Three.js WebGL2 Renderer
    this.threeRenderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.threeRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 2 : 2));
    this.threeRenderer.toneMapping = THREE.NoToneMapping;
    this.threeRenderer.outputColorSpace = THREE.SRGBColorSpace;
    this.gl = this.threeRenderer.getContext();

    // 2. Initialize Raw WebGL2 4x MSAA Stencil Pigment Pipeline
    this._initPigmentPipeline();

    // 3. Build Three.js 3D Studio Scene (Tray, Liquid Surface, Paper Sheet, Lighting)
    this._initThreeScene();

    // Handle mobile app-switch WebGL context loss gracefully
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this._initPigmentPipeline();
      this.liquidUniforms.uPigmentTex.value = this.pigmentThreeTex;
      this.paperUniforms.uPigmentTex.value = this.pigmentThreeTex;
      if (options.onContextRestored) options.onContextRestored();
    });

    // Paper transfer animation & interactive flip/rotate state
    this.paperTransform = createDefaultPaperTransform();
    this.paperRotCurr = 0;
    this.paperRotTarget = 0;
    this.paperScaleCurr = 1;
    this.paperScaleTarget = 1;
    this.paperRotatedFitScale = 1 / TRAY_ASPECT;

    this.transferState = {
      active: false,
      phase: 'idle', // 'animating' | 'showing' | 'closing' | 'idle'
      time: 0,
      duration: 2.65,
      onRevealReady: null,
    };

    // Raycaster for sub-pixel exact pointer -> tray UV conversion
    this.raycaster = new THREE.Raycaster();
    this.ndcVec = new THREE.Vector2();

    this.resize();
  }

  _initPigmentPipeline() {
    const gl = this.gl;

    // Compile stencil & pigment fill programs
    this.stencilProg = compileProgram(gl, STENCIL_VS, STENCIL_FS);
    this.stencilUniforms = {
      uAspect: gl.getUniformLocation(this.stencilProg, 'uAspect'),
    };

    this.fillProg = compileProgram(gl, FILL_VS, FILL_FS);
    this.fillUniforms = {
      uBounds: gl.getUniformLocation(this.fillProg, 'uBounds'),
      uAspect: gl.getUniformLocation(this.fillProg, 'uAspect'),
      uColor: gl.getUniformLocation(this.fillProg, 'uColor'),
      uOpacity: gl.getUniformLocation(this.fillProg, 'uOpacity'),
      uSeed: gl.getUniformLocation(this.fillProg, 'uSeed'),
      uGrain: gl.getUniformLocation(this.fillProg, 'uGrain'),
    };

    // Dynamic batched vertex buffer for all polygon fans
    this.packedCapacity = 131072; // initial floats (65k vertices)
    this.packedVerts = new Float32Array(this.packedCapacity);

    this.fanVAO = gl.createVertexArray();
    this.fanVBO = gl.createBuffer();
    gl.bindVertexArray(this.fanVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fanVBO);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Static unit quad VAO for bounding-box pigment fill & auto stencil clear
    this.quadVAO = gl.createVertexArray();
    this.quadVBO = gl.createBuffer();
    gl.bindVertexArray(this.quadVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVBO);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    // Resolved color texture (shared directly with Three.js via ExternalTexture!)
    this.resolvedTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.resolvedTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.texW, this.texH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);

    this.resolveFBO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.resolveFBO);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.resolvedTexture, 0);

    // Check hardware MSAA support
    const maxSamples = gl.getParameter(gl.MAX_SAMPLES) || 0;
    this.msaaSamples = Math.min(4, maxSamples);
    this.useMSAA = this.msaaSamples >= 2;

    if (this.useMSAA) {
      this.msaaFBO = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.msaaFBO);

      this.msaaColorRB = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.msaaColorRB);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.msaaSamples, gl.RGBA8, this.texW, this.texH);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.msaaColorRB);

      this.msaaStencilRB = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.msaaStencilRB);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.msaaSamples, gl.DEPTH24_STENCIL8, this.texW, this.texH);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, this.msaaStencilRB);

      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      if (status !== gl.FRAMEBUFFER_COMPLETE) {
        console.warn('MSAA FBO incomplete, falling back to single-sample stencil:', status);
        this.useMSAA = false;
      }
    }

    if (!this.useMSAA) {
      // Attach stencil renderbuffer directly to resolveFBO
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.resolveFBO);
      this.fallbackStencilRB = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.fallbackStencilRB);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, this.texW, this.texH);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, this.fallbackStencilRB);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.threeRenderer.resetState();

    // Wrap resolved WebGLTexture as zero-copy Three.js ExternalTexture!
    this.pigmentThreeTex = new THREE.ExternalTexture(this.resolvedTexture);
    this.pigmentThreeTex.minFilter = THREE.LinearFilter;
    this.pigmentThreeTex.magFilter = THREE.LinearFilter;
    this.pigmentThreeTex.wrapS = THREE.ClampToEdgeWrapping;
    this.pigmentThreeTex.wrapT = THREE.ClampToEdgeWrapping;
  }

  _initThreeScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#191614'); // Warm dark walnut studio desk

    // Perspective camera (narrow 26 deg FOV: crisp flat precision + genuine 3D paper peel!)
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
    this.camera.position.set(0, 0, 2.65);
    this.camera.lookAt(0, 0, 0);

    // Warm Artisan Workshop Lighting (lights the walnut & brass Tekne frame)
    const ambient = new THREE.AmbientLight(0xfff4e4, 0.72);
    this.scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff7eb, 1.35);
    keyLight.position.set(-1.4, 1.8, 3.0);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffe1b8, 0.45);
    rimLight.position.set(1.8, -1.2, 2.2);
    this.scene.add(rimLight);

    // ------------------------------------------------------------------------
    // CRAFTED ANATOLIAN WALNUT & BRASS EBRU TRAY (TEKNE)
    // ------------------------------------------------------------------------
    this.trayGroup = new THREE.Group();
    this.scene.add(this.trayGroup);

    const borderThick = 0.044;
    const borderDepth = 0.042;
    const walnutMat = new THREE.MeshStandardMaterial({
      color: 0x3b281c,
      roughness: 0.62,
      metalness: 0.06,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xb68d4c,
      roughness: 0.34,
      metalness: 0.78,
    });

    // Outer walnut wooden tray walls (4 sides around the liquid opening)
    const topBar = new THREE.Mesh(
      new THREE.BoxGeometry(TRAY_W + borderThick * 2, borderThick, borderDepth),
      walnutMat
    );
    topBar.position.set(0, TRAY_H * 0.5 + borderThick * 0.5, 0.008);

    const botBar = topBar.clone();
    botBar.position.set(0, -(TRAY_H * 0.5 + borderThick * 0.5), 0.008);

    const leftBar = new THREE.Mesh(
      new THREE.BoxGeometry(borderThick, TRAY_H, borderDepth),
      walnutMat
    );
    leftBar.position.set(-(TRAY_W * 0.5 + borderThick * 0.5), 0, 0.008);

    const rightBar = leftBar.clone();
    rightBar.position.set(TRAY_W * 0.5 + borderThick * 0.5, 0, 0.008);

    this.trayGroup.add(topBar, botBar, leftBar, rightBar);

    // Delicate inner brushed-brass lip inset around the water boundary
    const lipW = 0.0065;
    const lipD = 0.016;
    const lipTop = new THREE.Mesh(new THREE.BoxGeometry(TRAY_W + lipW * 2, lipW, lipD), brassMat);
    lipTop.position.set(0, TRAY_H * 0.5 + lipW * 0.5, 0.022);
    const lipBot = lipTop.clone();
    lipBot.position.set(0, -(TRAY_H * 0.5 + lipW * 0.5), 0.022);
    const lipLeft = new THREE.Mesh(new THREE.BoxGeometry(lipW, TRAY_H, lipD), brassMat);
    lipLeft.position.set(-(TRAY_W * 0.5 + lipW * 0.5), 0, 0.022);
    const lipRight = lipLeft.clone();
    lipRight.position.set(TRAY_W * 0.5 + lipW * 0.5, 0, 0.022);

    this.trayGroup.add(lipTop, lipBot, lipLeft, lipRight);

    // Corner brass inlays (subtle handcrafted detail)
    const cornerGeo = new THREE.BoxGeometry(0.016, 0.016, 0.004);
    const cx = TRAY_W * 0.5 + borderThick * 0.5;
    const cy = TRAY_H * 0.5 + borderThick * 0.5;
    [[-cx, -cy], [cx, -cy], [-cx, cy], [cx, cy]].forEach(([x, y]) => {
      const pin = new THREE.Mesh(cornerGeo, brassMat);
      pin.position.set(x, y, 0.029);
      this.trayGroup.add(pin);
    });

    // Soft feathered studio drop shadow behind tray (smooth Gaussian vignette, zero hard edges)
    const shadowGeo = new THREE.PlaneGeometry(TRAY_W + 0.30, TRAY_H + 0.30);
    const shadowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        void main() {
          vec2 d = abs(vUv - 0.5) * 2.0;
          vec2 box = max(d - vec2(0.82, 0.78), 0.0);
          float dist = length(box * vec2(1.0, 1.0));
          float alpha = exp(-dist * dist * 42.0) * 0.68;
          gl_FragColor = vec4(0.03, 0.02, 0.015, alpha);
        }
      `,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.set(0.01, -0.022, -0.025);
    this.trayGroup.add(shadowMesh);

    // ------------------------------------------------------------------------
    // KITRE LIQUID SURFACE MESH (Samples resolved 4x MSAA pigment texture!)
    // ------------------------------------------------------------------------
    this.liquidUniforms = {
      uPigmentTex: { value: this.pigmentThreeTex },
      uWaveTex: { value: this.waveSim.texture },
      uTexelSize: { value: new THREE.Vector2(1 / this.texW, 1 / this.texH) },
      uAspect: { value: TRAY_ASPECT },
      uWaveEnergy: { value: 0 },
      uToolType: { value: 0 },
      uCursorPos: { value: new THREE.Vector2(-10, -10) },
      uCursorRadius: { value: 0.08 },
      uCombAxis: { value: new THREE.Vector2(0, 1) },
      uCombPhase: { value: 0 },
      uCursorVisible: { value: 0 },
      uTime: { value: 0 },
    };

    this.liquidMat = new THREE.ShaderMaterial({
      uniforms: this.liquidUniforms,
      vertexShader: LIQUID_VS,
      fragmentShader: LIQUID_FS,
      depthWrite: true,
    });

    this.liquidMesh = new THREE.Mesh(new THREE.PlaneGeometry(TRAY_W, TRAY_H, 1, 1), this.liquidMat);
    this.liquidMesh.position.set(0, 0, 0);
    this.trayGroup.add(this.liquidMesh);

    // ------------------------------------------------------------------------
    // 3D HANDMADE COTTON PAPER SHEET ("Kağıda Al")
    // ------------------------------------------------------------------------
    this.paperUniforms = {
      uPigmentTex: { value: this.pigmentThreeTex },
      uTexelSize: { value: new THREE.Vector2(1 / this.texW, 1 / this.texH) },
      uPhase1Lay: { value: 0 },
      uPhase3Peel: { value: 0 },
      uSoak: { value: 0 },
      uAlpha: { value: 0 },
      uPortrait: { value: 0 },
      uFlipX: { value: 1 },
      uFlipY: { value: 0 },
    };

    this.paperMat = new THREE.ShaderMaterial({
      uniforms: this.paperUniforms,
      vertexShader: PAPER_VS,
      fragmentShader: PAPER_FS,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: true,
    });

    this.paperMesh = new THREE.Mesh(new THREE.PlaneGeometry(TRAY_W * 0.992, TRAY_H * 0.992, 56, 40), this.paperMat);
    this.paperMesh.position.set(0, 0, 0.015);
    this.paperMesh.visible = false;
    this.trayGroup.add(this.paperMesh);

    // Soft dark studio backdrop behind lifted 3D paper sheet so rotated prints pop cleanly
    this.paperBackdropMat = new THREE.MeshBasicMaterial({
      color: 0x120f0d,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.paperBackdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), this.paperBackdropMat);
    this.paperBackdropMesh.position.set(0, 0, 0.14);
    this.paperBackdropMesh.visible = false;
    this.trayGroup.add(this.paperBackdropMesh);
  }

  // Fit the 3D Ebru tray cleanly inside the viewport (auto-rotates 90 deg on portrait phones!)
  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.threeRenderer.setSize(w, h, false);
    this.camera.aspect = w / h;

    // On tall portrait mobile screens, rotate tray 90° to maximize painting area!
    const isPortrait = h > w * 1.08;
    this.isPortraitTray = isPortrait;
    this.trayGroup.rotation.z = isPortrait ? Math.PI * 0.5 : 0;
    this.trayGroup.updateMatrixWorld(true);
    if (this.paperUniforms) {
      this.paperUniforms.uPortrait.value = isPortrait ? 1.0 : 0.0;
    }

    // Measure actual top & bottom floating UI bars (in Zen mode, maximize tray edge-to-edge!)
    const isZen = document.body.classList.contains('zen-mode');
    const topEl = document.querySelector('.top-bar');
    const botEl = document.getElementById('bottom-dock');
    const measuredTop = isZen
      ? 10
      : (topEl ? Math.ceil(topEl.getBoundingClientRect().bottom) + 6 : (w < 768 ? 54 : 64));
    const measuredBot = isZen
      ? 10
      : (botEl && !document.body.classList.contains('transfer-mode')
          ? Math.ceil(h - botEl.getBoundingClientRect().top) + 8
          : (w < 768 ? 132 : 134));

    const topReserve = isZen ? 10 : Math.min(h * 0.22, Math.max(46, measuredTop));
    const botReserve = isZen ? 10 : Math.min(h * 0.34, Math.max(88, measuredBot));
    const sideReserve = isZen ? 10 : (w < 768 ? 8 : 24);

    const availW = Math.max(200, w - sideReserve * 2);
    const availH = Math.max(180, h - topReserve - botReserve);

    const totalTrayW = isPortrait ? (TRAY_H + 0.11) : (TRAY_W + 0.11);
    const totalTrayH = isPortrait ? (TRAY_W + 0.11) : (TRAY_H + 0.11);

    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalfV = Math.tan(vFovRad * 0.5);
    const tanHalfH = tanHalfV * this.camera.aspect;

    // Distance needed so tray fits cleanly in availW x availH
    const fracH = availH / h;
    const fracW = availW / w;
    const distForH = (totalTrayH * 0.5) / (tanHalfV * fracH);
    const distForW = (totalTrayW * 0.5) / (tanHalfH * fracW);
    const camZ = Math.max(distForH, distForW);

    // Shift camera Y slightly in world space so tray sits centered between top & bottom UI!
    const visibleHeightAtZ = 2 * camZ * tanHalfV;
    const centerShiftPx = (botReserve - topReserve) * 0.5;
    const worldShiftY = (centerShiftPx / h) * visibleHeightAtZ;

    this.camera.position.set(0, -worldShiftY, camZ);
    this.camera.lookAt(0, -worldShiftY, 0);
    this.camera.updateProjectionMatrix();

    // Compute exact scale factor so a 90°-rotated paper sheet fits cleanly inside the viewport!
    const distPaper = Math.max(0.5, camZ - 0.30);
    const visHAtPaper = 2 * distPaper * tanHalfV * (availH / h);
    const visWAtPaper = 2 * distPaper * tanHalfH * (availW / w);
    // When paper rotates 90° relative to trayGroup, its width/height swap relative to unrotated tray
    const rotPaperW = isPortrait ? TRAY_W : TRAY_H;
    const rotPaperH = isPortrait ? TRAY_H : TRAY_W;
    this.paperRotatedFitScale = Math.min(1.0, (visWAtPaper * 0.96) / rotPaperW, (visHAtPaper * 0.94) / rotPaperH);
    if (this.paperTransform && (this.paperTransform.rotateTurns & 1) === 1) {
      this.paperScaleTarget = this.paperRotatedFitScale;
    }
  }

  // Convert screen client (x, y) to exact tray physics coordinates { x: [0..aspect], y: [0..1], inside: bool }
  screenToTray(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.ndcVec.set(nx, ny);
    this.raycaster.setFromCamera(this.ndcVec, this.camera);

    const hits = this.raycaster.intersectObject(this.liquidMesh, false);
    if (hits.length > 0 && hits[0].uv) {
      return {
        x: hits[0].uv.x * TRAY_ASPECT,
        y: hits[0].uv.y,
        inside: true,
      };
    }

    // Even if slightly outside the tray (e.g., finishing a comb sweep off-edge!),
    // intersect the z=0 plane and transform into trayGroup local space (handles 90° portrait rotation!)
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const hitPt = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(plane, hitPt)) {
      this.trayGroup.worldToLocal(hitPt);
      const u = hitPt.x / TRAY_W + 0.5;
      const v = hitPt.y / TRAY_H + 0.5;
      return {
        x: u * TRAY_ASPECT,
        y: v,
        inside: u >= 0 && u <= 1 && v >= 0 && v <= 1,
      };
    }
    return null;
  }

  updateCursor(toolIndex, trayPos, radius, combAxisX, combAxisY, combPhase, visible) {
    this.liquidUniforms.uToolType.value = toolIndex;
    if (trayPos) {
      this.liquidUniforms.uCursorPos.value.set(trayPos.x, trayPos.y);
    }
    this.liquidUniforms.uCursorRadius.value = radius;
    this.liquidUniforms.uCombAxis.value.set(combAxisX, combAxisY);
    this.liquidUniforms.uCombPhase.value = combPhase;
    this.liquidUniforms.uCursorVisible.value = visible && !this.transferState.active ? 1.0 : 0.0;
  }

  // --------------------------------------------------------------------------
  // RAW WEBGL2 4x MSAA STENCIL-FAN PIGMENT RENDER PASS
  // --------------------------------------------------------------------------
  renderPigments(engine) {
    if (!engine.dirty) return;

    const gl = this.gl;
    const drops = engine.drops;

    // 1. Pack all visible drops into ONE dynamic Float32Array
    let totalFloats = 0;
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      if (d.maxX < -0.02 || d.minX > TRAY_ASPECT + 0.02 || d.maxY < -0.02 || d.minY > 1.02) continue;
      totalFloats += d.count * 2;
    }

    if (totalFloats > this.packedCapacity) {
      while (this.packedCapacity < totalFloats) this.packedCapacity *= 2;
      this.packedVerts = new Float32Array(this.packedCapacity);
    }

    const drawList = [];
    let floatOffset = 0;
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      if (d.maxX < -0.02 || d.minX > TRAY_ASPECT + 0.02 || d.maxY < -0.02 || d.minY > 1.02) continue;
      const len = d.count * 2;
      this.packedVerts.set(d.verts.subarray(0, len), floatOffset);
      drawList.push({
        drop: d,
        vertOffset: floatOffset >> 1,
        vertCount: d.count,
      });
      floatOffset += len;
    }

    // 2. Bind 4x MSAA FBO & clear to warm kitre cream background + stencil 0
    const targetFBO = this.useMSAA ? this.msaaFBO : this.resolveFBO;
    gl.bindFramebuffer(gl.FRAMEBUFFER, targetFBO);
    gl.viewport(0, 0, this.texW, this.texH);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.colorMask(true, true, true, true);
    gl.stencilMask(0xFF);
    gl.clearColor(KITRE_BG.rgb[0], KITRE_BG.rgb[1], KITRE_BG.rgb[2], 1.0);
    gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

    if (drawList.length > 0) {
      // Single batched GPU upload!
      gl.bindBuffer(gl.ARRAY_BUFFER, this.fanVBO);
      gl.bufferData(gl.ARRAY_BUFFER, this.packedVerts.subarray(0, floatOffset), gl.STREAM_DRAW);

      gl.enable(gl.STENCIL_TEST);
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      // Render each drop: Pass A (Stencil Fan) -> Pass B (BBox Pigment Fill + Auto-Clear Stencil!)
      const pad = 0.014;
      for (let i = 0; i < drawList.length; i++) {
        const item = drawList[i];
        const d = item.drop;

        // Pass A: Stencil Even-Odd Parity Fill (ZERO triangulation!)
        gl.useProgram(this.stencilProg);
        gl.uniform1f(this.stencilUniforms.uAspect, TRAY_ASPECT);
        gl.colorMask(false, false, false, false);
        gl.stencilFunc(gl.ALWAYS, 0, 0xFF);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
        gl.bindVertexArray(this.fanVAO);
        gl.drawArrays(gl.TRIANGLE_FAN, item.vertOffset, item.vertCount);

        // Pass B: Shade inside stencil & atomically ZERO stencil back to 0!
        const minX = Math.max(0.0, d.minX - pad);
        const minY = Math.max(0.0, d.minY - pad);
        const maxX = Math.min(TRAY_ASPECT, d.maxX + pad);
        const maxY = Math.min(1.0, d.maxY + pad);

        gl.useProgram(this.fillProg);
        gl.uniform1f(this.fillUniforms.uAspect, TRAY_ASPECT);
        gl.uniform4f(this.fillUniforms.uBounds, minX, minY, maxX, maxY);
        gl.uniform3f(this.fillUniforms.uColor, d.rgb[0], d.rgb[1], d.rgb[2]);
        gl.uniform1f(this.fillUniforms.uOpacity, d.opacity);
        gl.uniform1f(this.fillUniforms.uSeed, d.seed);
        gl.uniform1f(this.fillUniforms.uGrain, d.grain);

        gl.colorMask(true, true, true, true);
        gl.stencilFunc(gl.NOTEQUAL, 0, 0xFF);
        gl.stencilOp(gl.ZERO, gl.ZERO, gl.ZERO);
        gl.bindVertexArray(this.quadVAO);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      gl.disable(gl.STENCIL_TEST);
    }

    // 3. Hardware MSAA Resolve -> resolvedTexture (bound directly by Three.js!)
    if (this.useMSAA) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msaaFBO);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.resolveFBO);
      gl.blitFramebuffer(
        0, 0, this.texW, this.texH,
        0, 0, this.texW, this.texH,
        gl.COLOR_BUFFER_BIT,
        gl.LINEAR
      );
    }

    // 4. Cleanly restore WebGL state and inform Three.js!
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);
    gl.colorMask(true, true, true, true);
    gl.disable(gl.STENCIL_TEST);
    this.threeRenderer.resetState();

    engine.dirty = false;
  }

  // --------------------------------------------------------------------------
  // 3D PAPER TRANSFER ANIMATION & INTERACTIVE FLIP / ROTATE CONTROLS
  // --------------------------------------------------------------------------
  _syncPaperTransformUniforms() {
    this.paperUniforms.uFlipX.value = this.paperTransform.flipX ? 1.0 : 0.0;
    this.paperUniforms.uFlipY.value = this.paperTransform.flipY ? 1.0 : 0.0;
    const odd = (this.paperTransform.rotateTurns & 1) === 1;
    this.paperScaleTarget = odd ? this.paperRotatedFitScale : 1.0;
  }

  flipPaperHorizontal() {
    this.paperTransform = applyScreenFlipX(this.paperTransform);
    this._syncPaperTransformUniforms();
    return this.paperTransform;
  }

  flipPaperVertical() {
    this.paperTransform = applyScreenFlipY(this.paperTransform);
    this._syncPaperTransformUniforms();
    return this.paperTransform;
  }

  rotatePaperCW() {
    this.paperTransform = applyScreenRotateCW(this.paperTransform);
    this.paperRotTarget -= Math.PI * 0.5; // Always spin smoothly 90° clockwise
    this._syncPaperTransformUniforms();
    return this.paperTransform;
  }

  startPaperTransfer(onRevealReady = null) {
    this.paperTransform = createDefaultPaperTransform();
    this.paperRotCurr = 0;
    this.paperRotTarget = 0;
    this.paperScaleCurr = 1;
    this.paperScaleTarget = 1;
    this.paperMesh.rotation.z = 0;
    this.paperMesh.scale.set(1, 1, 1);
    this._syncPaperTransformUniforms();

    this.transferState.active = true;
    this.transferState.phase = 'animating';
    this.transferState.time = 0;
    this.transferState.onRevealReady = onRevealReady;
    this.paperMesh.visible = true;
    this.paperBackdropMesh.visible = true;
    this.paperBackdropMat.opacity = 0;
    this.paperUniforms.uPhase1Lay.value = 0;
    this.paperUniforms.uPhase3Peel.value = 0;
    this.paperUniforms.uSoak.value = 0;
    this.paperUniforms.uAlpha.value = 0;
  }

  closePaperTransfer() {
    this.transferState.active = false;
    this.transferState.phase = 'idle';
    this.paperMesh.visible = false;
    this.paperBackdropMesh.visible = false;
    this.paperBackdropMat.opacity = 0;
    this.paperMesh.rotation.z = 0;
    this.paperMesh.scale.set(1, 1, 1);
  }

  _updatePaperTransfer(dt) {
    if (!this.transferState.active) return;

    // Smoothly interpolate interactive 90° rotation & fit scaling
    const damp = 1 - Math.exp(-dt * 12);
    if (Math.abs(this.paperRotTarget - this.paperRotCurr) > 0.0005) {
      this.paperRotCurr += (this.paperRotTarget - this.paperRotCurr) * damp;
    } else {
      this.paperRotCurr = this.paperRotTarget;
    }
    if (Math.abs(this.paperScaleTarget - this.paperScaleCurr) > 0.0005) {
      this.paperScaleCurr += (this.paperScaleTarget - this.paperScaleCurr) * damp;
    } else {
      this.paperScaleCurr = this.paperScaleTarget;
    }
    this.paperMesh.rotation.z = this.paperRotCurr;
    this.paperMesh.scale.set(this.paperScaleCurr, this.paperScaleCurr, 1);

    if (this.transferState.phase !== 'animating') return;

    const prevT = this.transferState.time;
    this.transferState.time = Math.min(this.transferState.duration, prevT + dt);
    const p = this.transferState.time / this.transferState.duration;

    // Smooth phase curves
    const easeOutCubic = (x) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
    const easeInOutCubic = (x) => {
      const t = Math.max(0, Math.min(1, x));
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    };

    // Fade in sheet gently as it approaches tray
    this.paperUniforms.uAlpha.value = easeOutCubic(p / 0.12);

    // Phase 1 (0.00 -> 0.34): Lay down onto kitre water
    this.paperUniforms.uPhase1Lay.value = easeInOutCubic(p / 0.34);

    // Trigger subtle water ripple right when paper kisses the kitre surface!
    if (prevT / this.transferState.duration < 0.28 && p >= 0.28) {
      this.waveSim.disturb(TRAY_ASPECT * 0.5, 0.5, 0.45, 0.14);
    }

    // Phase 2 (0.30 -> 0.62): Capillary pigment absorption through cotton fibers
    this.paperUniforms.uSoak.value = easeInOutCubic((p - 0.30) / 0.32);

    // Phase 3 (0.62 -> 1.00): Graceful peel off the tray toward camera
    const peelVal = easeInOutCubic((p - 0.62) / 0.38);
    this.paperUniforms.uPhase3Peel.value = peelVal;
    // Gently dim the tray behind the lifted paper so rotated prints stand out cleanly
    this.paperBackdropMat.opacity = Math.max(0, (peelVal - 0.35) / 0.65) * 0.86;

    if (p >= 1.0) {
      this.transferState.phase = 'showing';
      if (this.transferState.onRevealReady) {
        const cb = this.transferState.onRevealReady;
        this.transferState.onRevealReady = null;
        cb();
      }
    }
  }

  // --------------------------------------------------------------------------
  // MAIN RENDER FRAME
  // --------------------------------------------------------------------------
  render(engine, dt, elapsedSec) {
    if (this.contextLost) return;
    this.renderPigments(engine);
    this._updatePaperTransfer(dt);

    this.liquidUniforms.uWaveEnergy.value = this.waveSim.energy;
    this.liquidUniforms.uTime.value = elapsedSec;

    this.threeRenderer.render(this.scene, this.camera);
  }

  // --------------------------------------------------------------------------
  // HIGH-RESOLUTION MIRRORED PAPER-TEXTURED PNG GENERATION & NATIVE SHARE
  // --------------------------------------------------------------------------
  _buildExportCanvas(engine) {
    // Ensure pigment FBO is 100% up to date
    engine.dirty = true;
    this.renderPigments(engine);

    const gl = this.gl;
    const w = this.texW;
    const h = this.texH;
    const pixels = new Uint8Array(w * h * 4);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.resolveFBO);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.threeRenderer.resetState();

    // Map directly into transformed canvas coordinates matching 3D paper preview (flipX, flipY, rotateTurns)!
    const isPortrait = this.isPortraitTray;
    const { width: rawW, height: rawH } = getExportDimensions(
      w,
      h,
      isPortrait,
      this.paperTransform.rotateTurns
    );
    const rawCanvas = document.createElement('canvas');
    rawCanvas.width = rawW;
    rawCanvas.height = rawH;
    const rawCtx = rawCanvas.getContext('2d');
    const imgData = rawCtx.createImageData(rawW, rawH);
    const dst = imgData.data;

    for (let oy = 0; oy < rawH; oy++) {
      const dstRow = oy * rawW * 4;
      for (let ox = 0; ox < rawW; ox++) {
        const { rx, ry } = exportPixelToGLTexel(ox, oy, w, h, isPortrait, this.paperTransform);
        const s = (ry * w + rx) * 4;
        const d = dstRow + ox * 4;
        const n = (((Math.sin(ox * 12.9898 + oy * 78.233) * 43758.5453) % 1) - 0.5) * 4.5;
        dst[d] = Math.max(0, Math.min(255, pixels[s] + n));
        dst[d + 1] = Math.max(0, Math.min(255, pixels[s + 1] + n * 0.96));
        dst[d + 2] = Math.max(0, Math.min(255, pixels[s + 2] + n * 0.90));
        dst[d + 3] = 255;
      }
    }
    rawCtx.putImageData(imgData, 0, 0);

    // Composite onto warm cream cotton print sheet with subtle absorption softness
    const pad = Math.round(Math.min(rawW, rawH) * 0.03);
    const outCanvas = document.createElement('canvas');
    outCanvas.width = rawW + pad * 2;
    outCanvas.height = rawH + pad * 2;
    const outCtx = outCanvas.getContext('2d');

    outCtx.fillStyle = '#F3EDE2';
    outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);

    outCtx.save();
    outCtx.filter = 'blur(0.45px)';
    outCtx.drawImage(rawCanvas, pad, pad, rawW, rawH);
    outCtx.restore();
    return outCanvas;
  }

  exportHighResPNG(engine, filenamePrefix = 'ebru-sanati') {
    const outCanvas = this._buildExportCanvas(engine);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
    link.download = `${filenamePrefix}-${stamp}.png`;
    link.href = outCanvas.toDataURL('image/png');
    link.click();
  }

  async shareHighResPNG(engine, filenamePrefix = 'ebru-sanati', shareTitle = 'Ebru Atölyesi') {
    const outCanvas = this._buildExportCanvas(engine);
    const blob = await new Promise((resolve) => outCanvas.toBlob(resolve, 'image/png'));
    if (!blob) return false;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
    const file = new File([blob], `${filenamePrefix}-${stamp}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ title: shareTitle, files: [file] });
      return true;
    }
    return false;
  }
}
