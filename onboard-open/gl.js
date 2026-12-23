// two passes, no off-screen buffers. The bodies: dark sheets that hide what is behind them. The light: dots strung on threads, added up.
// every vertex carries two places: a = lying as a loose thread of light, b = what that thread becomes. uG[land] says how far it has become it.
const COMMON = `#version 300 es
precision highp float;
uniform vec3 uCam; uniform float uAsp,uT,uPx,uMinS,uGain; uniform float uG[12],uR[12]; uniform vec2 uC; uniform vec3 uLoose; uniform float uLooseA;
float ease(float x){ x=clamp(x,0.,1.); return x*x*(3.-2.*x); }
// it rises from the heart outward
float grown(int l,float u){ return ease((uG[l]*1.5-u)/.5); }
vec4 proj(vec3 p){ vec3 q=p-uCam; float w=-q.z; return vec4(q.x+uC.x*w,(q.y+uC.y*w)/uAsp,(w*1.002-.2)*1.,w); }
`;
const VS_P = COMMON + `
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aC; layout(location=3) in vec4 aK;  // aA xyz,u  aB xyz,size  aK land, sway, phase, only-when-grown
out vec4 vC; out float vS;
void main(){ int l=int(aK.x*255.+.5); float g=grown(l,aA.w); vec3 p=mix(aA.xyz,aB.xyz,g); float d0=-p.z;
  float sw=aK.y; p.x+=sin(uT*.7+aK.z*6.28+p.y/d0*5.)*sw*.012*d0*g; p.y+=sin(uT*.9+aK.z*6.28+p.x/d0*7.)*sw*.006*d0;
  vec4 c=proj(p); float w=c.w; float r=uR[l]; float a=aC.a*smoothstep(0.,.12,r*1.12-aA.w)*mix(aK.w*uLooseA,1.,g);
  if(w<1.2||a<.004){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vC=vec4(0.); vS=1.; return; }
  float s=aB.w*uPx*min(d0/w,4.); a*=smoothstep(1.2,3.5,w); float t=max(s,uMinS); a*=min(1.,(s*s)/(t*t));
  a*=1.+.35*sin(uT*1.3+aK.z*40.);
  gl_Position=c; gl_PointSize=t*2.; vec3 k=aC.rgb*aC.rgb; float lu=dot(k,vec3(.35,.5,.15)); k=mix(uLoose*(lu*.9+.12)+vec3(.9,.95,1.)*smoothstep(.7,1.,lu)*.5,k,g); vC=vec4(k*a*uGain,1.); vS=t; }`;
const FS_P = `#version 300 es
precision highp float; in vec4 vC; in float vS; out vec4 o;
void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float k=exp(-r*3.6)-.027; o=vec4(vC.rgb*k*1.6,0.); }`;
const VS_M = COMMON + `
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aC; out vec3 vC; out float vG;
void main(){ int l=int(aB.w+.5); float g=grown(l,aA.w); vec3 p=mix(aA.xyz,aB.xyz,g); vC=aC.rgb*aC.rgb*g; vG=min(g,step(aA.w,uR[l])); gl_Position=proj(p); gl_Position.z+=.0006*gl_Position.w; }`;
const FS_M = `#version 300 es
precision highp float; in vec3 vC; in float vG; out vec4 o; void main(){ if(vG<.06) discard; o=vec4(vC,1.); }`;
const VS_H = `#version 300 es
precision highp float; layout(location=0) in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;
// the heart: very small and very bright, its glow dying away with no edge
const FS_H = `#version 300 es
precision highp float; uniform vec2 uRes,uC; uniform vec3 cGlow; uniform float uHeart; out vec4 o;
float h(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ vec2 q=(gl_FragCoord.xy-.5*uRes)/(.5*uRes.x)-vec2(uC.x,uC.y); float r=length(q);
  vec3 c=vec3(1.,.95,.84)*3.*exp(-r*230.)+vec3(1.,.78,.42)*(.62*exp(-r*44.)+.24*exp(-r*15.))+cGlow*(.075*exp(-r*7.)+.030*exp(-r*2.6));
  o=vec4(c*uHeart+(h(gl_FragCoord.xy)-.5)/255.,0.); }`;
export function makeGL(cv) {
  const gl = cv.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__keep });
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const w = gl.getActiveUniform(p, i), k = w.name.replace('[0]', ''); u[k] = [gl.getUniformLocation(p, w.name), w.type, w.size]; } return { p, u }; };
  const P = prog(VS_P, FS_P), M = prog(VS_M, FS_M), H = prog(VS_H, FS_H);
  const set = (pr, U) => { gl.useProgram(pr.p); for (const k in pr.u) { const v = U[k], [l, t, n] = pr.u[k]; if (v === undefined) throw new Error('uniform ' + k); if (n > 1) gl.uniform1fv(l, v); else if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else gl.uniform3fv(l, v); } };
  const vao = (at, idx) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); at.forEach(([d, n, t, nm], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, !!nm, 0, 0); }); if (idx) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); } gl.bindVertexArray(null); return a; };
  const tri = vao([[new Float32Array([-1, -1, 3, -1, -1, 3]), 2, gl.FLOAT]]); let pv, mv, pn = 0, mn = 0;
  return {
    load(S) { pn = S.n; mn = S.I.length; pv = vao([[S.A, 4, gl.FLOAT], [S.B, 4, gl.FLOAT], [S.C, 4, gl.UNSIGNED_BYTE, 1], [S.K, 4, gl.UNSIGNED_BYTE, 1]]); mv = vao([[S.mA, 4, gl.FLOAT], [S.mB, 4, gl.FLOAT], [S.mC, 4, gl.UNSIGNED_BYTE, 1]], S.I); },
    draw(U, w, h, frac = 1) {
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      set(M, U); gl.bindVertexArray(mv); gl.drawElements(gl.TRIANGLES, mn, gl.UNSIGNED_INT, 0);
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); set(P, U); gl.bindVertexArray(pv); gl.drawArrays(gl.POINTS, 0, Math.floor(pn * frac));
      gl.disable(gl.DEPTH_TEST); set(H, U); gl.bindVertexArray(tri); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
    },
  };
}
