// textures drawn at load, in code: the bare-tree atlas, and words cut or painted into wood and stone
import { THREE, rng } from './core.js';

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// four bare trees side by side. R = trunk and branches, G = where buds / leaves / blossom sit (the twig ends)
export function treeAtlas() {
  const W = 1024, H = 512, a = cv(W, H), b = cv(W, H), ca = a.getContext('2d'), cb = b.getContext('2d');
  ca.fillStyle = '#000'; ca.fillRect(0, 0, W, H); cb.fillStyle = '#000'; cb.fillRect(0, 0, W, H);
  ca.strokeStyle = '#fff'; ca.lineCap = 'round'; cb.globalCompositeOperation = 'lighter';
  for (let t = 0; t < 4; t++) {
    const r = rng(311 + t * 53), x0 = t * 256 + 128, spread = 0.44 + t * 0.06, lean = (r() - 0.5) * 0.05;
    const blob = (x, y, rad, k) => { const g = cb.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, `rgba(255,255,255,${k})`); g.addColorStop(1, 'rgba(255,255,255,0)'); cb.fillStyle = g; cb.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
    const seg = (x, y, ang, len, w) => { const nx = x + Math.sin(ang) * len, ny = y - Math.cos(ang) * len; ca.lineWidth = w; ca.beginPath(); ca.moveTo(x, y); ca.lineTo(nx, ny); ca.stroke(); return [nx, ny]; };
    const br = (x, y, ang, len, w, depth) => {
      for (let s = 0; s < 3; s++) { ang += (r() - 0.5) * 0.3; if (Math.abs(x - x0) > 96) ang *= 0.35; if (y < 26) ang = ang * 0.3 + Math.sign(ang || 1) * 1.3; [x, y] = seg(x, y, ang, len / 3, Math.max(0.55, w * (1 - s * 0.1))); }
      if (depth <= 0) { blob(x, y, 7 + r() * 6, 0.55); for (let k = 0; k < 3; k++) { const p = seg(x, y, ang + (r() - 0.5) * 1.6, 5 + r() * 7, 0.55); blob(p[0], p[1], 5 + r() * 4, 0.4); } return; }
      if (depth <= 2) blob(x, y, 9 + r() * 5, 0.3);
      const n = depth > 3 ? 2 : (r() < 0.4 ? 3 : 2);
      for (let k = 0; k < n; k++) br(x, y, ang * 0.8 + (k - (n - 1) / 2) * spread * (0.8 + r() * 0.5) + (r() - 0.5) * 0.3, len * (0.66 + r() * 0.14), w * 0.66, depth - 1);
    };
    let x = x0, y = H, ang = lean;
    for (let s = 0; s < 8; s++) {
      [x, y] = seg(x, y, ang, 27, 9.5 - s * 0.45); ang += (r() - 0.5) * 0.03;
      if (s >= 4) br(x, y, (s % 2 ? 1 : -1) * (0.6 + r() * 0.4), 38 + r() * 18, 2.8, 3);
    }
    br(x, y, ang - 0.3, 70, 5.6, 5); br(x, y, ang + 0.32, 66, 5.2, 5); br(x, y, ang + (r() - 0.5) * 0.16, 80, 5.8, 5);
  }
  const da = ca.getImageData(0, 0, W, H).data, db = cb.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const s = ((H - 1 - j) * W + i) * 4, o = (j * W + i) * 4; out[o] = da[s]; out[o + 1] = db[s]; out[o + 2] = 0; out[o + 3] = 255; }
  const tex = new THREE.DataTexture(out, W, H, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}

// a line of words as a mask (white on black), for carving into things. Hand-cut: each character sits a little off.
export function wordTex(text, o = {}) {
  const n = Math.max(1, [...text].length), S = o.size || 96, W = Math.min(1024, Math.ceil(S * (n + 0.8))), H = Math.ceil(S * 1.5), c = cv(W, H), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'center';
  g.font = `${o.weight || 600} ${S * 0.82}px "Songti SC","Noto Serif CJK SC","Source Han Serif SC","STSong","SimSun",serif`;
  const r = rng(o.seed || 5), step = W / (n + 0.8);
  [...text].forEach((ch, i) => { g.save(); g.translate(step * (i + 0.9), H / 2 + (r() - 0.5) * S * (o.wob || 0.1)); g.rotate((r() - 0.5) * (o.wob || 0.1) * 0.9); g.fillText(ch, 0, 0); g.restore(); });
  const tex = new THREE.CanvasTexture(c); tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4; tex.needsUpdate = true;
  tex.userData.aspect = W / H;
  return tex;
}

// the print of a hand pressed flat
export function handTex(seed = 1) {
  const c = cv(128, 128), g = c.getContext('2d'), r = rng(seed); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round';
  g.beginPath(); g.ellipse(64, 86, 24, 26, 0, 0, 6.3); g.fill();
  [[-0.95, 30, 11, 30, 92], [-0.3, 44, 11, 46, 70], [-0.04, 50, 12, 62, 64], [0.22, 46, 11, 77, 67], [0.5, 36, 9, 89, 76]].forEach(([a, len, w, x, y]) => { g.lineWidth = w + r() * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * len, y - Math.cos(a) * len); g.stroke(); });
  const tex = new THREE.CanvasTexture(c); tex.userData.aspect = 1; return tex;
}
