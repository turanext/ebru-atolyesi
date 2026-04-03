import React, { useRef, useState, useEffect } from 'react';
import { StyleSheet, View, Text, PanResponder, Dimensions, TouchableOpacity } from 'react-native';
import { GLView } from 'expo-gl';
import { StatusBar } from 'expo-status-bar';

const { width, height } = Dimensions.get('window');

// ---------------------------------------------------------
// Shaders
// ---------------------------------------------------------
const vertexShaderSource = `
  attribute vec2 position;
  varying vec2 vUv;
  void main() {
    vUv = position * 0.5 + 0.5;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

// Ping-pong fragment shader for Ebru Simulation
const fragmentShaderSource = `
  precision highp float;
  varying vec2 vUv;
  
  uniform sampler2D u_texture;
  uniform vec2 u_resolution;
  
  // Touch inputs
  uniform vec2 u_touch;
  uniform vec2 u_prev_touch;
  uniform float u_is_touching;
  
  // Brush/Color settings
  uniform vec3 u_color;
  uniform float u_aspect;
  uniform float u_brush_radius;
  uniform float u_tool_mode; // 0.0 = Damla (Drop), 1.0 = Biz (Draw/Drag)

  void main() {
    vec2 st = vUv;
    vec2 p = st;
    p.y = 1.0 - p.y; // Flip Y for matching RN touch coords

    vec2 p_aspect = p;
    p_aspect.x *= u_aspect;

    vec2 t = u_touch;
    t.x *= u_aspect;
    
    vec2 pt = u_prev_touch;
    pt.x *= u_aspect;

    // Dist to current touch
    float distToTouch = distance(p_aspect, t);
    
    vec2 displaced_st = st;

    if (u_is_touching > 0.5) {
      if (u_tool_mode < 0.5) {
        // --- MODE: DAMLA (DROP) ---
        // Pushes existing colors outwards like real water marbling
        vec2 dir = normalize(p_aspect - t);
        // Force calculation (strongest near drop)
        float force = exp(-distToTouch * 30.0) * 0.015;
        displaced_st -= dir * force; // push texture outwards
        displaced_st.y = 1.0 - (1.0 - displaced_st.y); // maintain Y flip logic
      } else {
        // --- MODE: BIZ (AWL/DRAG) ---
        // Drags the colors along the trajectory of the touch gesture
        vec2 dir = normalize(t - pt);
        float distToLine = distToTouch; // Simplified for now, just pulling near touch
        float force = exp(-distToTouch * 50.0) * 0.02 * distance(t, pt);
        displaced_st -= dir * force;
      }
    }

    // Clamp to prevent edge bleeding
    displaced_st = clamp(displaced_st, 0.0, 1.0);

    // Read previous color from displaced coordinate
    vec4 prevColor = texture2D(u_texture, displaced_st);
    vec3 outColor = prevColor.rgb;

    // Default background (water) if completely black/empty
    if (length(outColor) < 0.01) {
       outColor = vec3(0.95, 0.94, 0.90); // Off-white/cream paper color
    }

    // Apply color paint ONLY if in Damla mode and near center
    if (u_is_touching > 0.5 && u_tool_mode < 0.5) {
      if (distToTouch < u_brush_radius) {
        float edge = smoothstep(u_brush_radius, u_brush_radius * 0.8, distToTouch);
        outColor = mix(outColor, u_color, edge);
      }
    }

    gl_FragColor = vec4(outColor, 1.0);
  }
`;

// Simple shader to draw texture to screen
const renderFragmentShaderSource = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D u_texture;
  void main() {
    gl_FragColor = texture2D(u_texture, vUv);
  }
`;

// ---------------------------------------------------------
// Helper functions
// ---------------------------------------------------------
function createShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl, vertexShader, fragmentShader) {
  const program = gl.createProgram();
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program));
    return null;
  }
  return program;
}

// ---------------------------------------------------------
// Component
// ---------------------------------------------------------
export default function App() {
  const [toolMode, setToolMode] = useState(0); // 0 = Damla, 1 = Biz
  const [activeColor, setActiveColor] = useState([0.8, 0.1, 0.2]); // RGB normalized
  
  const glRef = useRef(null);
  
  const touchState = useRef({
    isTouching: 0.0,
    x: 0.5,
    y: 0.5,
    px: 0.5,
    py: 0.5
  });

  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: (evt) => {
      const { pageX, pageY } = evt.nativeEvent;
      const nx = pageX / width;
      const ny = pageY / height;
      touchState.current = {
        isTouching: 1.0,
        x: nx, y: ny, px: nx, py: ny
      };
    },
    onPanResponderMove: (evt) => {
      const { pageX, pageY } = evt.nativeEvent;
      const nx = pageX / width;
      const ny = pageY / height;
      touchState.current.px = touchState.current.x;
      touchState.current.py = touchState.current.y;
      touchState.current.x = nx;
      touchState.current.y = ny;
    },
    onPanResponderRelease: () => {
      touchState.current.isTouching = 0.0;
    },
  });

  const colors = [
    { name: 'Kırmızı', value: [0.85, 0.15, 0.15], hex: '#d92626' },
    { name: 'Mavi', value: [0.15, 0.35, 0.85], hex: '#2659d9' },
    { name: 'Sarı', value: [0.90, 0.80, 0.10], hex: '#e6cc19' },
    { name: 'Yeşil', value: [0.10, 0.65, 0.25], hex: '#19a640' },
    { name: 'Siyah', value: [0.10, 0.10, 0.10], hex: '#1a1a1a' },
  ];

  const onContextCreate = (gl) => {
    glRef.current = gl;
    const aspect = gl.drawingBufferWidth / gl.drawingBufferHeight;

    // Create Ping-Pong Buffers
    const createFBO = () => {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.drawingBufferWidth, gl.drawingBufferHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      
      return { fbo, texture };
    };

    let fboA = createFBO();
    let fboB = createFBO();

    // Shaders Compilation
    const vs = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource);
    const fsSim = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource);
    const fsRender = createShader(gl, gl.FRAGMENT_SHADER, renderFragmentShaderSource);

    const progSim = createProgram(gl, vs, fsSim);
    const progRender = createProgram(gl, vs, fsRender);

    // Quad geometry
    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);

    // Uniform locations: Sim
    const uSimRes = gl.getUniformLocation(progSim, 'u_resolution');
    const uSimTouch = gl.getUniformLocation(progSim, 'u_touch');
    const uSimPrevTouch = gl.getUniformLocation(progSim, 'u_prev_touch');
    const uSimIsTouching = gl.getUniformLocation(progSim, 'u_is_touching');
    const uSimColor = gl.getUniformLocation(progSim, 'u_color');
    const uSimAspect = gl.getUniformLocation(progSim, 'u_aspect');
    const uSimBrushRadius = gl.getUniformLocation(progSim, 'u_brush_radius');
    const uSimToolMode = gl.getUniformLocation(progSim, 'u_tool_mode');

    // Uniform locations: Render
    const uTexSim = gl.getUniformLocation(progSim, 'u_texture');
    const uTexRender = gl.getUniformLocation(progRender, 'u_texture');

    // Clear initial texture with paper color (A and B)
    [fboA, fboB].forEach(target => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(0.95, 0.94, 0.90, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    });

    const drawQuad = (program) => {
      const posLoc = gl.getAttribLocation(program, 'position');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const render = () => {
      if (!glRef.current) return;

      // 1. Sim Pass (Read from FBO_A, write to FBO_B)
      gl.useProgram(progSim);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fboB.fbo);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fboA.texture);
      gl.uniform1i(uTexSim, 0);

      gl.uniform2f(uSimRes, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform2f(uSimTouch, touchState.current.x, touchState.current.y);
      gl.uniform2f(uSimPrevTouch, touchState.current.px, touchState.current.py);
      gl.uniform1f(uSimIsTouching, touchState.current.isTouching);
      gl.uniform3f(uSimColor, activeColor[0], activeColor[1], activeColor[2]);
      gl.uniform1f(uSimAspect, aspect);
      gl.uniform1f(uSimBrushRadius, 0.05); // Adjustable brush size
      gl.uniform1f(uSimToolMode, toolMode);

      drawQuad(progSim);

      // 2. Render Pass (Read from FBO_B, write to Screen)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(progRender);
      
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fboB.texture);
      gl.uniform1i(uTexRender, 0);
      
      drawQuad(progRender);

      // 3. Swap buffers
      const temp = fboA;
      fboA = fboB;
      fboB = temp;

      gl.endFrameEXP();
      requestAnimationFrame(render);
    };

    render();
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <View style={{ flex: 1 }} {...panResponder.panHandlers}>
        <GLView style={styles.glView} onContextCreate={onContextCreate} />
      </View>
      
      {/* UI Overlay */}
      <View style={styles.overlay}>
        <View style={styles.header}>
          <Text style={styles.title}>Ebru Sanatı</Text>
          <Text style={styles.subtitle}>Tekne hazır, damlatmaya başla.</Text>
        </View>
        
        <View style={styles.bottomControls}>
          {/* Colors */}
          <View style={styles.palette}>
            {colors.map((c, i) => (
              <TouchableOpacity
                key={i}
                style={[
                  styles.colorBtn,
                  { backgroundColor: c.hex },
                  activeColor[0] === c.value[0] && activeColor[1] === c.value[1] ? styles.activeColorBtn : {}
                ]}
                onPress={() => setActiveColor(c.value)}
              />
            ))}
          </View>
          
          {/* Tools */}
          <View style={styles.tools}>
            <TouchableOpacity 
              style={[styles.toolBtn, toolMode === 0 ? styles.toolBtnActive : {}]}
              onPress={() => setToolMode(0)}>
              <Text style={styles.toolText}>Damlat (Drop)</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.toolBtn, toolMode === 1 ? styles.toolBtnActive : {}]}
              onPress={() => setToolMode(1)}>
              <Text style={styles.toolText}>Biz (Awl/Drag)</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1E1E1E',
  },
  glView: {
    flex: 1,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'space-between',
    pointerEvents: 'box-none',
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: 24,
    pointerEvents: 'none',
  },
  title: {
    fontSize: 28,
    color: '#333',
    fontWeight: 'bold',
    letterSpacing: 1,
    textShadowColor: 'rgba(255,255,255,0.5)',
    textShadowOffset: {width: 1, height: 1},
    textShadowRadius: 3
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(50,50,50,0.8)',
    marginTop: 4,
  },
  bottomControls: {
    paddingBottom: 40,
    pointerEvents: 'box-none',
    alignItems: 'center',
  },
  palette: {
    flexDirection: 'row',
    marginBottom: 20,
    backgroundColor: 'rgba(255,255,255,0.7)',
    padding: 12,
    borderRadius: 30,
    backdropFilter: 'blur(10px)',
  },
  colorBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginHorizontal: 8,
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  activeColorBtn: {
    borderColor: '#333',
    transform: [{ scale: 1.1 }]
  },
  tools: {
    flexDirection: 'row',
  },
  toolBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.1)',
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 24,
    marginHorizontal: 8,
  },
  toolBtnActive: {
    backgroundColor: '#333',
    borderColor: '#333',
  },
  toolText: {
    color: '#333',
    fontSize: 16,
    fontWeight: '600',
  }
});
