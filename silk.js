(function () {
  'use strict';

const VS = `#version 300 es
void main(){
  vec2 v = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(v * 2.0 - 1.0, 0.0, 1.0);
}`;

const FS_SCENE = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform vec2  uRes;
uniform float uFlow;
uniform float uColorFlow;
uniform float uBass;
uniform float uHigh;
uniform float uAir;

const float PI  = 3.14159265359;
const float TAU = 6.28318530718;
const mat2  R2  = mat2(0.80, 0.60, -0.60, 0.80);
const float SCENE_ASPECT = 16.0 / 9.0;
const vec2  ANCHOR = vec2(0.80, 0.70);

float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f); float a = hash21(i); float b = hash21(i+vec2(1.0,0.0)); float c = hash21(i+vec2(0.0,1.0)); float d = hash21(i+vec2(1.0,1.0)); return mix(mix(a,b,u.x), mix(c,d,u.x), u.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for(int i = 0; i < 4; i++){ s += a * vnoise(p); p = R2*p*2.03 + 13.7; a *= 0.5; } return s; }
float fbm3(vec2 p){ float s = 0.0, a = 0.5; for(int i = 0; i < 3; i++){ s += a * vnoise(p); p = R2*p*2.07 + 7.3; a *= 0.5; } return s*1.14; }
float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 toneLum(vec3 c, float l){ return c * (l / max(luma(c), 1e-3)); }

float fibreLayer(float x, float y, float seed, float t, float scale, float widthMul){
  float xf = x * scale;
  float id = floor(xf);
  float f = fract(xf) - 0.5;
  float ph = hash21(vec2(id, seed)) * TAU;
  f -= (hash21(vec2(id, seed+4.3)) - 0.5) * 0.30;
  float pix = abs(f) / max(fwidth(xf), 0.0001);
  float wPix = (0.9 + 1.5*hash21(vec2(id+3.1, seed+7.7))) * widthMul;
  float line = 1.0 - smoothstep(wPix*0.5, wPix*0.5 + 1.8, pix);
  float slow = 0.45 + 0.55 * sin(y*4.0 - t + ph*1.3);
  line *= slow;
  line *= 0.30 + 0.70*hash21(vec2(id*1.73, seed+2.31));
  return line;
}

vec3 renderSilk(vec2 p, float t){
  vec3 col = vec3(0.011, 0.034, 0.042);
  col += vec3(0.019, 0.060, 0.067) * exp(-1.35 * length((p - vec2(-0.58, 0.12)) * vec2(0.62, 1.05)));
  col += vec3(0.004, 0.018, 0.026) * exp(-1.8 * length(p - vec2(0.58, 0.48)));
  col += vec3(0.008, 0.017, 0.020) * (fbm(p*3.60 + 7.0) - 0.5);
  col += vec3(0.005, 0.011, 0.013) * (fbm(p*1.30 + 2.0) - 0.5);

  vec2 F = vec2(1.10, -0.28);
  vec2 q = p - F;
  float r = length(q);
  float ad = atan(q.y, -q.x);
  float up = 0.010 + 0.260 * smoothstep(0.0, 1.90, r);
  float mTop = 1.0 - smoothstep(0.0, 0.015, ad - up);
  float yL = -0.565 + 0.300 * p.x;
  float mBot = 1.0 - smoothstep(0.0, 0.060, yL - p.y);
  float fanW = mTop * mBot;

  float xB = -0.57 - 0.840*p.y + 0.780*p.y*p.y;
  float above = ad - up;
  float turnSmooth = smoothstep(xB + 0.03, xB - 0.12, p.x) * (1.0 - smoothstep(0.0, 0.03, above));

  float bgMask = (0.18 + 0.82*(1.0 - smoothstep(-0.60, 0.40, p.x))) * (0.55 + 0.45*smoothstep(-0.72, 0.15, p.y)) * mix(1.0 - smoothstep(0.02, 0.40, fanW), 0.35, turnSmooth);
  float gradT = smoothstep(-0.75, 0.85, -p.x*0.55 - p.y*0.45);
  col += vec3(0.030, 0.082, 0.088) * gradT * 0.50;

  vec2 dR = normalize(vec2(0.82, -0.57));
  vec2 nR = vec2(-dR.y, dR.x);
  float wpR = 0.090 * sin(p.x*0.30 + p.y*0.12 + 0.40);
  float redHair = fibreLayer(dot(p, nR) + wpR - 0.10, dot(p, dR)*1.20, 31.0, -t*0.55, 60.0, 1.75);

  vec2 dT = normalize(vec2(0.985, 0.17));
  // Rotate the local fibre direction instead of offsetting its coordinate.
  // This bends the filaments while keeping their spacing stable, so large
  // bend values don't collapse into a dense field of straight lines.
  float tealBend = 5.00;
  float bendPhase = sin(p.x*0.55 - p.y*0.20 + 0.30);
  float tealAngle = -0.05 * tealBend * bendPhase;
  float ca = cos(tealAngle);
  float sa = sin(tealAngle);
  vec2 dTR = vec2(dT.x*ca - dT.y*sa, dT.x*sa + dT.y*ca);
  vec2 nTR = vec2(-dTR.y, dTR.x);
  float tealHair = fibreLayer(dot(p, nTR) - 0.08, dot(p, dTR)*1.15, 41.0, t*0.45, 120.0, 1.35);

  col += vec3(0.62, 0.070, 0.042) * redHair * bgMask * 0.13;
  col += vec3(0.10, 0.30, 0.29) * tealHair * bgMask * 0.14;

  col += vec3(0.090, 0.010, 0.007) * mix(1.0, 0.55, turnSmooth)
       * mBot * (above < 0.0 ? 1.0 : exp(-above * 3.0));

  float kk = 0.006 + 0.030 * smoothstep(-0.55, 0.20, ad);
  float s1 = fibreLayer(ad - kk * r * r, r*1.05, 2.0, t, 260.0, 1.30);
  float root = smoothstep(0.95, 0.0, r);
  float edgeBoost = exp(-max(up - ad, 0.0) * 20.0);

  float env = above < 0.0 ? 1.0 : (exp(-above * 5.0) * 0.90 + exp(-above * 0.80) * 0.25);
  float baseI = s1 * mBot * (0.55 + 0.45*root);
  float strandI = baseI * env * (1.0 + 0.90*edgeBoost*(0.50 + 0.50*root));

  float sid = floor((ad - kk * r * r) * 260.0);

  float hero = step(0.93, hash21(vec2(sid, 13.7)));
  float upper = smoothstep(-0.32, -0.18, p.y);
  strandI *= mix(1.0, mix(0.12, 1.0, hero), upper);

  float keepRed = step(0.78, hash21(vec2(sid, 9.7)));
  float xBs = xB + (hash21(vec2(sid, 5.3)) - 0.5) * 0.45;
  float dPast = max(xBs - p.x, 0.0);
  float fadeG = exp(-dPast / mix(0.12, 0.40, hash21(vec2(sid, 7.1))));
  float fadeR = exp(-dPast / mix(0.50, 1.30, hash21(vec2(sid, 8.3))));
  float tw = mix(0.06, 0.25, hash21(vec2(sid, 11.1)));
  float turnS = smoothstep(xBs + 0.03, xBs - tw, p.x) * (1.0 - smoothstep(0.0, 0.03, above));
  float isGreen = turnS * (1.0 - keepRed);
  strandI *= mix(fadeR, fadeG, isGreen);

  // time-driven colour flow: every strand gets its own drifting hue, with
  // warm coral/amber/rose on the fan and teal/green/blue in the cool tail.
  // Luminance is normalised so the flow changes hue, not overall brightness.
  float cphase = uColorFlow + sid*0.06 + r*0.35
               + (hash21(vec2(sid, 4.7)) - 0.5)*0.8 + uBass*0.6;
  float s1c = 0.5 - 0.5*cos(cphase);
  float s2c = 0.5 - 0.5*cos(cphase*2.0 + 1.7);
  vec3 warm = mix(vec3(1.00, 0.30, 0.16), vec3(1.00, 0.48, 0.18), s1c);
  warm = mix(warm, vec3(0.96, 0.18, 0.30), s2c*0.55);
  vec3 cool = mix(vec3(0.14, 0.50, 0.46), vec3(0.22, 0.68, 0.55), s1c);
  cool = mix(cool, vec3(0.18, 0.48, 0.72), s2c*0.55);
  float travel = 0.50 + 0.40*clamp(uHigh*0.7 + uAir*0.3, 0.0, 1.0);
  warm = mix(vec3(1.00, 0.32, 0.18), warm, travel);
  cool = mix(vec3(0.16, 0.50, 0.46), cool, travel);
  warm = toneLum(warm, 0.50);
  cool = toneLum(cool, 0.41);
  vec3 strandCol = mix(warm, vec3(1.00, 0.85, 0.70), root*0.85);
  strandCol = mix(strandCol, cool, isGreen*0.90);
  col += strandCol * strandI * 1.15;

  col += vec3(0.18, 0.44, 0.44) * tealHair * 0.05 * mTop;

  col = col / (1.0 + max(col - 1.0, 0.0)*0.5);
  return max(col, 0.0);
}

void main(){
#ifdef USE_MSAA
  // per-sample shading: this reconstructs the sample position whether the
  // implementation reports gl_FragCoord at the pixel centre or at the sample
  vec2 fp = floor(gl_FragCoord.xy) + gl_SamplePosition;
  float flow = uFlow + float(gl_SampleID) * 1e-6;
#else
  vec2 fp = gl_FragCoord.xy;
  float flow = uFlow;
#endif
  // Cover-fit the 16:9 artwork into the viewport, anchored at (0.8, 0.7),
  // measured from the top-left, so phones and ultrawide screens are filled
  // with no letterboxing.
  vec2 surface = vec2(fp.x / uRes.x, 1.0 - fp.y / uRes.y);
  float aspect = uRes.x / uRes.y;
  float visW = min(1.0, aspect / SCENE_ASPECT);
  float visH = min(1.0, SCENE_ASPECT / aspect);
  vec2 sceneUV = vec2((1.0 - visW) * ANCHOR.x + surface.x * visW,
                      (1.0 - visH) * ANCHOR.y + surface.y * visH);
  vec2 p = vec2((sceneUV.x - 0.5) * SCENE_ASPECT, 0.5 - sceneUV.y);
  fragColor = vec4(renderSilk(p, flow), 1.0);
}`;

const FS_BRIGHT = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform sampler2D uTex; uniform vec2 uSize; uniform float uThresh;
void main(){ vec2 uv = gl_FragCoord.xy/uSize; vec3 c = texture(uTex, uv).rgb; float l = max(c.r, max(c.g, c.b)); fragColor = vec4(c * smoothstep(uThresh, 1.05, l), 1.0); }`;

const FS_BLUR = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform sampler2D uTex; uniform vec2 uSize; uniform vec2 uDir; uniform float uSpread;
void main(){
  vec2 uv = gl_FragCoord.xy / uSize;
  vec2 off = uDir / uSize * uSpread;
  vec3 c = texture(uTex, uv).rgb * 0.2270270270;
  c += (texture(uTex, uv + off).rgb + texture(uTex, uv - off).rgb) * 0.1945945946;
  c += (texture(uTex, uv + off*2.0).rgb + texture(uTex, uv - off*2.0).rgb) * 0.1216216216;
  c += (texture(uTex, uv + off*3.0).rgb + texture(uTex, uv - off*3.0).rgb) * 0.0540540541;
  c += (texture(uTex, uv + off*4.0).rgb + texture(uTex, uv - off*4.0).rgb) * 0.0162162162;
  fragColor = vec4(c, 1.0);
}`;

const FS_COMP = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform sampler2D uScene; uniform sampler2D uBloom; uniform vec2 uSize; uniform float uTime;
const float GRAIN_FPS = 30.0;
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
void main(){
  vec2 uv = gl_FragCoord.xy / uSize;
  // at exactly 2x this bilinear tap averages the 2x2 scene block, which is the
  // exact 4-sample box resolve (no extra blur, no detail loss)
  vec3 c = texture(uScene, uv).rgb;
  vec2 ca = (uv - 0.5)*0.0026;
  c += vec3(texture(uBloom, uv + ca).r, texture(uBloom, uv).g, texture(uBloom, uv - ca).b) * 0.60;
  c += vec3(0.004, 0.011, 0.013);
  c = c / (1.0 + max(c - 0.80, 0.0)*0.55);

  float fr = floor(uTime*GRAIN_FPS);
  vec2 pg = floor(gl_FragCoord.xy);
  float g0 = hash21(pg + fr*17.13 + 3.1);
  float g1 = hash21(pg*0.5 + fr*7.31 + 11.1);
  float g2 = hash21(pg + fr*29.7 + 71.3);
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  float shadow = mix(1.0, 0.28, smoothstep(0.0, 0.30, lum));
  c += (vec3((g0 - 0.5)*0.055 + (g2 - 0.5)*0.024 + (g1 - 0.5)*0.020) + vec3(g0 - 0.5, g2 - 0.5, g1 - 0.5)*0.009) * shadow;

  vec2 p = (gl_FragCoord.xy - 0.5*uSize) / uSize.y;
  c *= 1.0 - 0.32*pow(length(p * vec2(0.86, 1.06)), 2.2);
  fragColor = vec4(max(c, 0.0), 1.0);
}`;

function init(stage) {
  if (!stage || stage.querySelector('canvas')) return;
  const params = new URLSearchParams(location.search);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const forceMotion = params.get('motion') === '1';

  // When motion is reduced, the high-resolution poster remains in place and
  // no WebGL work is started at all.
  if (reducedMotion && !forceMotion) return;

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  stage.insertBefore(canvas, stage.firstChild);

  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) return;

  try {
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(sh);
        gl.deleteShader(sh);
        throw new Error(log);
      }
      return sh;
    };
    const makeProgram = (fs) => {
      const p = gl.createProgram();
      gl.attachShader(p, compile(gl.VERTEX_SHADER, VS));
      gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(p);
        gl.deleteProgram(p);
        throw new Error(log);
      }
      return p;
    };

    const sampleVars = gl.getExtension('OES_sample_variables');
    const maxSamples = gl.getParameter(gl.MAX_SAMPLES) || 1;
    const useMSAA = !!sampleVars && maxSamples >= 2;
    const msaaSamples = useMSAA ? Math.min(4, maxSamples) : 1;
    const sceneSrc = useMSAA
      ? FS_SCENE.replace('#version 300 es', '#version 300 es\n#extension GL_OES_sample_variables : enable\n#define USE_MSAA 1')
      : FS_SCENE;
    const sceneProg  = makeProgram(sceneSrc);
    const brightProg = makeProgram(FS_BRIGHT);
    const blurProg   = makeProgram(FS_BLUR);
    const compProg   = makeProgram(FS_COMP);

    const loc = (p, names) => { const o = {}; for (const n of names) o[n] = gl.getUniformLocation(p, n); return o; };
    const sceneU  = loc(sceneProg,  ['uRes','uFlow','uColorFlow','uBass','uHigh','uAir']);
    const brightU = loc(brightProg, ['uTex','uSize','uThresh']);
    const blurU   = loc(blurProg,   ['uTex','uSize','uDir','uSpread']);
    const compU   = loc(compProg,   ['uScene','uBloom','uSize','uTime']);

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const makeTarget = (w, h) => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { tex, fb, w, h };
    };
    const dropTarget = (t) => { if (!t) return; gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); };

    const makeMS = (w, h, n) => {
      const rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!ok) { gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(rb); return null; }
      return { fb, rb, w, h };
    };

    let T = null;
    const ensureTargets = (w, h) => {
      if (T && T.w === w && T.h === h) return;
      if (T) {
        dropTarget(T.scene); dropTarget(T.bA); dropTarget(T.bB);
        if (T.ms) { gl.deleteFramebuffer(T.ms.fb); gl.deleteRenderbuffer(T.ms.rb); }
      }
      const bw = Math.max(2, Math.floor(w/2)), bh = Math.max(2, Math.floor(h/2));
      T = {
        w, h, bw, bh,
        scene: makeTarget(w, h),
        bA: makeTarget(bw, bh),
        bB: makeTarget(bw, bh),
        ms: useMSAA ? makeMS(w, h, msaaSamples) : null,
      };
    };

    let paused = params.get('freeze') === '1';
    let dprScale = Math.min(window.devicePixelRatio || 1, 1.5);
    let W = 2, H = 2;
    let elapsed = Math.max(0, parseFloat(params.get('t')) || 0);
    const SILK_SPEED = 3.0;
    let flow = elapsed * 0.30 * SILK_SPEED;
    let colorFlow = elapsed * 0.55 * SILK_SPEED;
    let ready = false;
    let raf = 0;
    let last = performance.now();
    let acc = 0, frames = 0;

    const resize = () => {
      const rect = stage.getBoundingClientRect();
      W = Math.max(2, Math.round(rect.width * dprScale));
      H = Math.max(2, Math.round(rect.height * dprScale));
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      ensureTargets(W, H);
    };

    // Slow, mutually incommensurate waves replace the audio bands so the
    // palette keeps drifting without any soundtrack.
    const lfo = (t, a, b, p) => 0.5 + 0.5*Math.sin(t*a + Math.sin(t*b + p)*1.9 + p);
    const bass = lfo(elapsed, 0.127, 0.041, 1.7);
    const high = lfo(elapsed, 0.193, 0.067, 4.1);
    const air  = lfo(elapsed, 0.071, 0.029, 2.3);

    const blurPass = (srcTex, dst, dx, dy, spread) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
      gl.viewport(0, 0, dst.w, dst.h);
      gl.useProgram(blurProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, srcTex);
      gl.uniform1i(blurU.uTex, 0);
      gl.uniform2f(blurU.uSize, dst.w, dst.h);
      gl.uniform2f(blurU.uDir, dx, dy);
      gl.uniform1f(blurU.uSpread, spread);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const frame = (now) => {
      raf = 0;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;

      if (!paused) {
        elapsed += dt;
        const b = lfo(elapsed, 0.127, 0.041, 1.7);
        const h = lfo(elapsed, 0.193, 0.067, 4.1);
        flow += dt * (0.20 + 0.30*b) * SILK_SPEED;
        colorFlow += dt * (0.24 + 0.85*b + 0.30*h) * SILK_SPEED;
      }

      const bassNow = paused ? bass : lfo(elapsed, 0.127, 0.041, 1.7);
      const highNow = paused ? high : lfo(elapsed, 0.193, 0.067, 4.1);
      const airNow  = paused ? air  : lfo(elapsed, 0.071, 0.029, 2.3);

      acc += dt; frames++;
      if (acc > 1.8 && frames > 30) {
        const avg = acc / frames;
        if (avg > 0.034 && dprScale > 0.7) dprScale = Math.max(0.7, dprScale - 0.1);
        acc = 0; frames = 0;
      }

      resize();

      gl.useProgram(sceneProg);
      gl.uniform2f(sceneU.uRes, T.w, T.h);
      gl.uniform1f(sceneU.uFlow, flow);
      gl.uniform1f(sceneU.uColorFlow, colorFlow);
      gl.uniform1f(sceneU.uBass, bassNow);
      gl.uniform1f(sceneU.uHigh, highNow);
      gl.uniform1f(sceneU.uAir, airNow);
      if (T.ms) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms.fb);
        gl.viewport(0, 0, T.w, T.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms.fb);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.scene.fb);
        gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      } else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.scene.fb);
        gl.viewport(0, 0, T.w, T.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, T.bA.fb);
      gl.viewport(0, 0, T.bw, T.bh);
      gl.useProgram(brightProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, T.scene.tex);
      gl.uniform1i(brightU.uTex, 0);
      gl.uniform2f(brightU.uSize, T.bw, T.bh);
      gl.uniform1f(brightU.uThresh, 0.97);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      blurPass(T.bA.tex, T.bB, 1, 0, 1.0);
      blurPass(T.bB.tex, T.bA, 0, 1, 1.0);
      blurPass(T.bA.tex, T.bB, 1, 0, 2.2);
      blurPass(T.bB.tex, T.bA, 0, 1, 2.2);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, T.w, T.h);
      gl.useProgram(compProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, T.scene.tex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, T.bA.tex);
      gl.uniform1i(compU.uScene, 0);
      gl.uniform1i(compU.uBloom, 1);
      gl.uniform2f(compU.uSize, T.w, T.h);
      gl.uniform1f(compU.uTime, elapsed);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (!ready) { canvas.classList.add('is-ready'); ready = true; }
      if (!paused && !document.hidden) raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (raf || paused) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    window.addEventListener('resize', resize, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else start();
    });

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      stop();
    });
    canvas.addEventListener('webglcontextrestored', () => location.reload());

    resize();
    if (paused) {
      frame(performance.now());
    } else {
      raf = requestAnimationFrame(frame);
    }
  } catch (err) {
    // Keep the static poster in place if shader setup fails.
    console.error(err);
  }
}

window.SilkFilaments = { mount: init };
})();
