// Her house on the summit: a broad stone-and-timber lodge she built by hand. Wide porch, wide door, lit windows.
// Shared by poster/ and world/. Local coords: x across, y above the summit pad (y0), z toward the path (+z = front).
// IN: the room inside (local x, z; heights above the terrace): floor F, ceiling C, the slit in the roof and the stair that climbs to the gable window
export const IN = { X0: -3.2, X1: 7.1, Z0: -8, Z1: .4, F: .25, C: 9.7, SZ0: -6.6, SZ1: -.2, RISE: 6.45, SL0: -7.6, SL1: .2, SLW: .08, COT: Math.cos(72 * Math.PI / 180) / Math.sin(72 * Math.PI / 180) };
export const HOUSE = { T: 2.4, TX: 16, TZ0: -14, TZ1: 9.6, WX: 12, WZ0: -12, WZ1: 1, STAIR_W: 2.4, SZ0: 6.0, SZ1: 9.6, DOOR_Z: 1.06 };

export function buildHouse(g, y0, zc, rr, gd) {       // gd: where the two door leaves go when they are to swing (the walking world); without it the house is the closed solid it always was
  const T = HOUSE.T, WH = 4.8;
  const STONE = [.40, .37, .33], WOOD = [.19, .125, .08], WOOD2 = [.27, .18, .11], SHK = [.115, .10, .088], OAK = [.42, .30, .17], DOOR = [.27, .17, .095];
  const BARK = [.15, .11, .08], CUTF = [.78, .62, .40], IRON = [.05, .05, .055], GLOW = [1.0, .60, .27];
  const Y = v => y0 + v, Z = v => zc + v;
  const E = (poly, z0, z1, col, fc) => g.extr(poly.map(p => [p[0], Y(p[1])]), Z(z0), Z(z1), col, fc);
  const B = (x0, x1, ya, yb, z0, z1, col, top) => g.box(Math.min(x0, x1), Math.max(x0, x1), Y(ya), Y(yb), Z(z0), Z(z1), col, top);
  const k = (c, f) => c.map(v => v * f);
  const id = n => { g.cur = [n, 0]; };

  // --- stone terrace holding the top of the mountain level, low parapet, stairs up from the path
  id(1);
  E([[-17.8, -14], [-2.4, -14], [-2.4, T], [-16, T]], -14, 9.6, STONE); E([[2.4, -14], [17.8, -14], [16, T], [2.4, T]], -14, 9.6, STONE);
  E([[-2.4, -14], [2.4, -14], [2.4, T], [-2.4, T]], -14, 6.0, STONE);
  for (const s of [-1, 1]) { B(s * 16, s * 15.4, T, T + .8, -14, 9.6, STONE, k(STONE, 1.15)); B(s * 16, s * 2.4, T, T + .8, 9.0, 9.6, STONE, k(STONE, 1.15)); B(s * 2.4, s * 2.95, T, T + .8, 6.0, 9.0, STONE, k(STONE, 1.15)); }
  B(-16, 16, T, T + .8, -14, -13.4, STONE, k(STONE, 1.15));
  for (let i = 1; i <= 12; i++) {
    const f = rr(.9, 1.08); B(-2.4, 2.4, -3, T - i * .2 - .09, 6 + (i - 1) * .3, 6 + i * .3 - .02, k(STONE, .7 * f), k(STONE, .6 * f));
    if (g.slab) { id(5); const c1 = -.9 + rr(-.5, .5), c2 = .9 + rr(-.5, .5); for (const [xa, xb] of [[-2.39, c1 - .012], [c1 + .012, c2 - .012], [c2 + .012, 2.39]]) g.slab(xa, xb, Z(6 + (i - 1) * .3 - .02), Z(6 + i * .3 + .035), Y(T - i * .2 + rr(-.008, .008)), Y(T - i * .2 - .1), k([.58, .555, .51], rr(.8, 1.1))); id(1); }
  }
  // --- ground floor: thick laid stone
  if (!gd) B(-12, 12, T, T + WH, -12, 1, STONE);
  else {                                                                                                   // the same stone, now with a room in it: a doorway and one window cut through the front
    B(-12, IN.X0, T, T + WH, -12, 1, STONE); B(IN.X0, 12, T, T + WH, -12, IN.Z0, STONE); B(IN.X1, 12, T, T + WH, IN.Z0, 1, STONE);
    B(IN.X0, -1.5, T, T + WH, IN.Z1, 1, STONE); B(-1.5, 1.5, T + 3.15, T + WH, IN.Z1, 1, STONE); B(-1.5, 1.5, T, T + .25, IN.Z1, 1, STONE);
    B(1.5, 3.5, T, T + WH, IN.Z1, 1, STONE); B(3.5, 6.7, T, T + 1.25, IN.Z1, 1, STONE); B(3.5, 6.7, T + 3.3, T + WH, IN.Z1, 1, STONE); B(6.7, IN.X1, T, T + WH, IN.Z1, 1, STONE);
  }
  // --- chimney
  E([[6.2, T + 4], [8.6, T + 4], [8.4, T + 17.3], [6.4, T + 17.3]], -7.6, -5.2, STONE);
  E([[6.0, T + 17.3], [8.8, T + 17.3], [8.8, T + 17.8], [6.0, T + 17.8]], -7.9, -4.9, k(STONE, .8));
  // --- timber gable above the stone, boards upright
  id(2);
  const s = .78;
  const GAB = [[-12.3, T + WH], [12.3, T + WH], [12.3, T + WH + 1.2], [0, T + WH + 1.2 + 12.3 * s], [-12.3, T + WH + 1.2]];
  if (!gd) E(GAB, -12.3, 1.5, WOOD, WOOD2);
  else {                                                                                                   // the same gable without its underside (that would be a lid on the room); only the strips that oversail the stone are kept
    const pp = GAB.map(p => [p[0], Y(p[1])]), z0 = Z(-12.3), z1 = Z(1.5);
    for (let i = 1; i < 4; i++) { g.tri([pp[0][0], pp[0][1], z1], [pp[i][0], pp[i][1], z1], [pp[i + 1][0], pp[i + 1][1], z1], [0, 0, 1], WOOD2); g.tri([pp[0][0], pp[0][1], z0], [pp[i + 1][0], pp[i + 1][1], z0], [pp[i][0], pp[i][1], z0], [0, 0, -1], WOOD); }
    for (let i = 1; i < 5; i++) { const a = pp[i], b = pp[(i + 1) % 5]; g.quad([a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], WOOD); }
    const dn = (xa, xb, za, zb) => g.quad([xa, Y(T + WH), Z(za)], [xb, Y(T + WH), Z(za)], [xb, Y(T + WH), Z(zb)], [xa, Y(T + WH), Z(zb)], WOOD);
    dn(-12.3, 12.3, 1, 1.5); dn(-12.3, 12.3, -12.3, -12); dn(-12.3, -12, -12, 1); dn(12, 12.3, -12, 1);
  }
  // --- roof: broad, moderate pitch, deep eaves
  id(3);
  const ry = x => T + WH + 1.3 + 12.3 * s - s * Math.abs(x), ex = 14.8;
  E([[0, ry(0)], [ex, ry(ex)], [ex, ry(ex) + .55], [0, ry(0) + .55]], -13.6, 3.1, SHK);
  E([[0, ry(0) + .55], [-ex, ry(ex) + .55], [-ex, ry(ex)], [0, ry(0)]], -13.6, 3.1, SHK);
  // porch roof, lean-to across the front
  { const a = [-9.9, Y(T + 3.85), Z(6.3)], b = [9.9, Y(T + 3.85), Z(6.3)], c = [9.9, Y(T + 4.65), Z(1.0)], d = [-9.9, Y(T + 4.65), Z(1.0)];
    g.quad(a, b, c, d, SHK); const dn = p => [p[0], p[1] - .22, p[2]]; id(0); g.quad(dn(a), dn(d), dn(c), dn(b), k(OAK, .55)); }
  id(0);
  for (let x = -9.3; x < 9.4; x += 1.24) {                                                                 // rafters carrying the porch roof
    const keep = g.aux, hw = .055, yF = Y(T + 3.85 - .22 - .17), yB = Y(T + 4.65 - .22 - .17), zF = Z(6.3), zB = Z(1.0), c = k(OAK, rr(.5, .7)); g.aux = [2, (x * 3.77 + 9) % 1, 3];
    g.quad([x - hw, yF, zF], [x - hw, yB, zB], [x + hw, yB, zB], [x + hw, yF, zF], c);
    g.quad([x + hw, yF, zF], [x + hw, yB, zB], [x + hw, yB + .19, zB], [x + hw, yF + .19, zF], c);
    g.quad([x - hw, yF, zF], [x - hw, yF + .19, zF], [x - hw, yB + .19, zB], [x - hw, yB, zB], c);
    g.aux = keep;
  }
  B(-9.9, 9.9, T + 3.6, T + 3.86, 6.1, 6.32, k(OAK, .8));
  g.cyl([0, Y(ry(0) + .5), Z(-13.9)], [0, Y(ry(0) + .5), Z(3.4)], .3, .3, 8, WOOD2, OAK);                 // ridge log
  for (const sx of [-1, 1]) g.cyl([sx * 14.2, Y(ry(14.2) - .15), Z(-13.8)], [sx * 14.2, Y(ry(14.2) - .15), Z(3.3)], .22, .22, 7, WOOD2, OAK);  // eave purlins
  B(-12.4, 12.4, T + WH - .25, T + WH + .1, 1.0, 1.72, k(OAK, .7), OAK);                                         // beam under the gable
  for (let x = -11.6; x < 11.7; x += 1.45) B(x - .2, x + .2, T + WH + .1, T + WH + .45, 1.0, 1.9, k(OAK, .7), OAK); // joist ends, pale where she sawed them
  // --- porch: timber deck, four posts, a beam
  id(2); B(-9.4, 9.4, T, T + .25, 1, 5.7, k(OAK, .5), k(OAK, .85));
  id(0);
  for (const x of [-9.0, -3.0, 3.0, 9.0]) { B(x - .17, x + .17, T + .25, T + 3.5, 5.05, 5.39, k(OAK, .8)); B(x - .3, x + .3, T + .25, T + .45, 4.92, 5.52, k(STONE, 1.0)); }
  B(-9.6, 9.6, T + 3.5, T + 3.8, 4.98, 5.46, k(OAK, .75), OAK);
  // --- windows: warm inside
  const frame = k(OAK, .62);
  const winZ = (x0, x1, ya, yb, z, nv, nh) => {       // on a wall facing +z
    id(4); g.quad([x0, Y(ya), Z(z)], [x1, Y(ya), Z(z)], [x1, Y(yb), Z(z)], [x0, Y(yb), Z(z)], GLOW);
    id(0);
    B(x0 - .22, x1 + .22, yb, yb + .26, z - .05, z + .2, frame); B(x0 - .28, x1 + .28, ya - .16, ya, z - .05, z + .28, frame, k(OAK, .9));
    B(x0 - .16, x0, ya, yb, z - .05, z + .16, frame); B(x1, x1 + .16, ya, yb, z - .05, z + .16, frame);
    for (let i = 1; i <= nv; i++) { const x = x0 + (x1 - x0) * i / (nv + 1); B(x - .035, x + .035, ya, yb, z, z + .07, frame); }
    for (let i = 1; i <= nh; i++) { const y = ya + (yb - ya) * i / (nh + 1); B(x0, x1, y - .035, y + .035, z, z + .07, frame); }
  };
  const winX = (sx, z0, z1, ya, yb) => {              // on a side wall
    const x = sx * 12.03; id(4);
    if (sx < 0) g.quad([x, Y(ya), Z(z0)], [x, Y(ya), Z(z1)], [x, Y(yb), Z(z1)], [x, Y(yb), Z(z0)], GLOW);
    else g.quad([x, Y(ya), Z(z1)], [x, Y(ya), Z(z0)], [x, Y(yb), Z(z0)], [x, Y(yb), Z(z1)], GLOW);
    id(0);
    B(sx * 11.95, sx * 12.2, yb, yb + .24, z0 - .2, z1 + .2, frame); B(sx * 11.95, sx * 12.28, ya - .15, ya, z0 - .25, z1 + .25, frame);
    B(sx * 11.95, sx * 12.16, ya, yb, z0 - .14, z0, frame); B(sx * 11.95, sx * 12.16, ya, yb, z1, z1 + .14, frame);
    const zm = (z0 + z1) / 2; B(sx * 12.0, sx * 12.1, ya, yb, zm - .035, zm + .035, frame); const ym = (ya + yb) / 2; B(sx * 12.0, sx * 12.1, ym - .035, ym + .035, z0, z1, frame);
  };
  for (const sx of [-1, 1]) {
    winZ(sx > 0 ? 3.5 : -6.7, sx > 0 ? 6.7 : -3.5, T + 1.25, T + 3.3, 1.03, 2, 1);
    winZ(sx > 0 ? 9.3 : -11.1, sx > 0 ? 11.1 : -9.3, T + 1.45, T + 3.1, 1.03, 1, 1);
    winX(sx, -9.8, -7.2, T + 1.3, T + 3.2); winX(sx, -4.6, -2.0, T + 1.3, T + 3.2);
  }
  winZ(-1.9, 1.9, T + WH + 1.9, T + WH + 4.5, 1.53, 2, gd ? 0 : 1);                                         // where she stands to look down the line there is no bar across
  for (const sx of [-1, 1]) winZ(sx > 0 ? 4.4 : -6.2, sx > 0 ? 6.2 : -4.4, T + WH + 1.9, T + WH + 3.5, 1.53, 1, 1);                                                          // the loft
  // --- the door: wide, double, planked. Closed. Each board its own piece of wood, hung on forged straps.
  const gM = g; if (gd) g = gd;
  id(0); if (!gd) g.quad([-1.5, Y(T + .25), Z(1.055)], [1.5, Y(T + .25), Z(1.055)], [1.5, Y(T + 3.15), Z(1.055)], [-1.5, Y(T + 3.15), Z(1.055)], k(DOOR, .08));
  for (const sx of [-1, 1]) {
    let x = .012; const ws = [.31, .27, .33, .26, .30];
    for (let i = 0; i < 5; i++) { const w = ws[sx > 0 ? i : 4 - i], d = 1.085 + rr(0, .016), f = rr(.78, 1.2); B(sx * x, sx * (x + w - .007), T + .26 + rr(0, .012), T + 3.14, 1.055, d, k([DOOR[0] * 1.25, DOOR[1] * 1.3, DOOR[2] * 1.35], f)); x += w; }
  }
  g = gM; id(0);
  B(-1.85, -1.5, T + .25, T + 3.15, 1.0, 1.3, frame); B(1.5, 1.85, T + .25, T + 3.15, 1.0, 1.3, frame);
  B(-2.1, 2.1, T + 3.15, T + 3.55, 1.0, 1.36, frame, k(OAK, .9));
  if (gd) g = gd;
  id(6);
  for (const sx of [-1, 1]) for (const y of [T + .46, T + 1.25, T + 2.2, T + 2.98]) for (let i = 0; i < 10; i++) { const x = sx * (.07 + i * .147 + rr(-.012, .012)), yy = y + rr(-.012, .012); g.cyl([x, Y(yy), Z(1.08)], [x, Y(yy), Z(1.112)], .012, .009, 6, k(IRON, 1.4), k(IRON, 2.6)); }   // clenched nails where the ledges sit behind
  for (const sx of [-1, 1]) {
    for (const y of [T + .72, T + 1.72, T + 2.66]) {
      E([[sx > 0 ? .5 : -1.5, y + .028], [sx > 0 ? 1.5 : -.5, y + (sx > 0 ? 0 : .028)], [sx > 0 ? 1.5 : -.5, y + (sx > 0 ? .11 : .082)], [sx > 0 ? .5 : -1.5, y + (sx > 0 ? .082 : .11)]], 1.10, 1.118, IRON);   // strap hinges, drawn out to a taper
      for (let i = 0; i < 5; i++) g.cyl([sx * (1.42 - i * .2), Y(y + .055), Z(1.115)], [sx * (1.42 - i * .2), Y(y + .055), Z(1.134)], .019, .012, 7, k(IRON, 2.2), k(IRON, 3.6));
      g.cyl([sx * 1.52, Y(y - .03), Z(1.14)], [sx * 1.52, Y(y + .14), Z(1.14)], .028, .028, 8, IRON, IRON);                                           // the pin
    }
    B(sx * .10, sx * .23, T + 1.22, T + 1.88, 1.10, 1.112, IRON);                                           // back plate
    g.cyl([sx * .165, Y(T + 1.32), Z(1.11)], [sx * .165, Y(T + 1.32), Z(1.19)], .014, .014, 6, IRON);
    g.cyl([sx * .165, Y(T + 1.78), Z(1.11)], [sx * .165, Y(T + 1.78), Z(1.19)], .014, .014, 6, IRON);
    g.cyl([sx * .165, Y(T + 1.29), Z(1.19)], [sx * .165, Y(T + 1.81), Z(1.19)], .019, .019, 8, k(IRON, 1.6), IRON);   // the pull, worn brighter by her hand
  }
  if (gd) { g.cur = [7, 1]; g.quad([-.011, Y(T + .28), Z(1.06)], [-.001, Y(T + .28), Z(1.06)], [-.001, Y(T + 3.12), Z(1.06)], [-.011, Y(T + 3.12), Z(1.06)], [1., .86, .62]); }   // daylight from the room showing between the leaves
  g = gM;
  id(0);
  id(1); B(-2.0, 2.0, T + .25, T + .42, 1.0, 1.75, k(STONE, .9), k(STONE, 1.2));                          // threshold
  // --- things she uses: a bench under the window, split wood stacked dry under the porch, the chopping block
  id(0);
  B(3.6, 6.6, T + .72, T + .82, 1.25, 1.85, k(OAK, .7), OAK); B(3.75, 3.9, T + .25, T + .72, 1.3, 1.8, k(OAK, .6)); B(6.3, 6.45, T + .25, T + .72, 1.3, 1.8, k(OAK, .6));
  for (let j = 0; j < 3; j++) for (let x = -11.5 + j * .2; x < -7.3 - j * .2; x += .41) g.cyl([x, Y(T + .45 + j * .37), Z(1.08)], [x, Y(T + .45 + j * .37), Z(2.0)], .2, .2, 7, BARK, k(CUTF, rr(.8, 1.1)));
  g.cyl([-6.5, Y(T), Z(7.0)], [-6.5, Y(T + .62), Z(7.0)], .5, .46, 10, BARK, CUTF);

  if (gd) inside();
  // --- inside: one room of stone and timber, open to a board ceiling. A slit in the roof lies in the plane of the cut, so the noon sun comes down as one sheet
  // onto a stair that carries the line of the path on up to the gable window. What is in the room is what she opened the line with.
  function inside() {
    let sd = 7; const r2 = (a, b) => { sd = (sd * 16807) % 2147483647; return a + (b - a) * (sd / 2147483647); };
    const { X0, X1, Z0, Z1 } = IN, F = T + IN.F, C = T + IN.C;
    const P3 = p => [p[0], Y(p[1]), Z(p[2])], q4 = (a, b, c, d, col) => g.quad(P3(a), P3(b), P3(c), P3(d), col);
    const wallX = (x, dir, za, zb, ya, yb, col) => dir > 0 ? q4([x, ya, zb], [x, ya, za], [x, yb, za], [x, yb, zb], col) : q4([x, ya, za], [x, ya, zb], [x, yb, zb], [x, yb, za], col);
    const wallZ = (z, dir, xa, xb, ya, yb, col) => dir > 0 ? q4([xa, ya, z], [xb, ya, z], [xb, yb, z], [xa, yb, z], col) : q4([xb, ya, z], [xa, ya, z], [xa, yb, z], [xb, yb, z], col);
    const flatY = (y, dir, xa, xb, za, zb, col) => dir > 0 ? q4([xa, y, zb], [xb, y, zb], [xb, y, za], [xa, y, za], col) : q4([xa, y, za], [xb, y, za], [xb, y, zb], [xa, y, zb], col);
    const beam = (xa, xb, z0, yA, z1, yB, h, col) => {                                                  // a timber running up a slope in z
      const keep = g.aux; g.aux = [2, (xa * 3.3 + z0 * 1.7 + 9) % 1, 3];
      q4([xa, yB, z1], [xb, yB, z1], [xb, yA, z0], [xa, yA, z0], col); q4([xa, yA - h, z0], [xb, yA - h, z0], [xb, yB - h, z1], [xa, yB - h, z1], col);
      q4([xb, yB - h, z1], [xb, yA - h, z0], [xb, yA, z0], [xb, yB, z1], col); q4([xa, yA - h, z0], [xa, yB - h, z1], [xa, yB, z1], [xa, yA, z0], col);
      q4([xb, yA - h, z0], [xa, yA - h, z0], [xa, yA, z0], [xb, yA, z0], col); q4([xa, yB - h, z1], [xb, yB - h, z1], [xb, yB, z1], [xa, yB, z1], col);
      g.aux = keep;
    };
    const BRD = k(WOOD2, 1.25), FLR = k(OAK, .62);
    // floor, the timber walls above the stone, the ceiling with its slit
    id(2); flatY(F, 1, X0, X1, Z0, Z1, FLR);
    wallX(X0, 1, Z0, Z1, T + WH, C, BRD); wallX(X1, -1, Z0, Z1, T + WH, C, BRD); wallZ(Z0, 1, X0, X1, T + WH, C, BRD);
    wallZ(Z1, -1, X0, -1.9, T + WH, C, BRD); wallZ(Z1, -1, 1.9, X1, T + WH, C, BRD); wallZ(Z1, -1, -1.9, 1.9, T + WH, T + WH + 1.9, BRD); wallZ(Z1, -1, -1.9, 1.9, T + WH + 4.5, C, BRD);
    flatY(T + WH + 1.9, 1, -1.9, 1.9, Z1, 1.5, FLR); wallX(-1.9, 1, Z1, 1.5, T + WH + 1.9, T + WH + 4.5, BRD); wallX(1.9, -1, Z1, 1.5, T + WH + 1.9, T + WH + 4.5, BRD);   // the gable window's reveal
    id(0); { const keep = g.aux; g.aux = [0, 0, 0]; const CL = k(OAK, .5);
      flatY(C, -1, X0, -IN.SLW, Z0, Z1, CL); flatY(C, -1, IN.SLW, X1, Z0, Z1, CL); flatY(C, -1, -IN.SLW, IN.SLW, Z0, IN.SL0, CL); flatY(C, -1, -IN.SLW, IN.SLW, IN.SL1, Z1, CL); flatY(T + WH + 4.5, -1, -1.9, 1.9, Z1, 1.5, CL); g.aux = keep; }
    g.cur = [7, 0]; flatY(C + .02, -1, -IN.SLW, IN.SLW, IN.SL0, IN.SL1, [1., .97, .88]);                // the sky in the slit
    id(0);
    for (const z of [-7.4, -6.1, -4.8, -3.5, -2.2, -.9]) B(X0, X1, C - .3, C, z - .09, z + .09, k(OAK, r2(.5, .68)));      // joists under the boards
    B(X0, X1, T + WH - .03, T + WH + .2, Z0, Z0 + .17, k(OAK, .6)); B(X0, X1, T + WH - .03, T + WH + .2, Z1 - .17, Z1, k(OAK, .6));       // wall plates on the stone
    B(X0, X0 + .17, T + WH - .03, T + WH + .2, Z0, Z1, k(OAK, .6)); B(X1 - .17, X1, T + WH - .03, T + WH + .2, Z0, Z1, k(OAK, .6));
    B(X0, X1, T + WH + .05, T + WH + .35, -7.14, -6.86, k(OAK, .62)); for (const x of [-1.7, 3.6]) B(x - .1, x + .1, T + WH + .35, C - .3, -7.1, -6.9, k(OAK, .58));   // a tie across the back, two posts to the joists
    // the stack comes down through the room as plain stone, the firebox cold and swept
    id(1); B(6.2, X1, F, T + 4.02, -7.6, -5.2, STONE); wallX(6.195, -1, -7.0, -5.8, F, F + 1.0, k(STONE, .05)); B(6.1, 6.2, F + 1.0, F + 1.24, -7.25, -5.55, k(STONE, 1.25));
    // --- the stair: straight, in line with the path, open treads, up to the window
    id(0);
    const NT = 30, RS = IN.RISE / NT, GO = (IN.SZ1 - IN.SZ0) / NT, ly = z => F + (z - IN.SZ0) / (IN.SZ1 - IN.SZ0) * IN.RISE;
    for (let i = 1; i <= NT; i++) { const zc2 = IN.SZ0 + (i - .5) * GO, y = F + i * RS, f = r2(.62, .86); B(-.62, .62, y - .055, y, zc2 - .135, zc2 + .135, k(OAK, f * .8), k(OAK, f)); }
    for (const s of [-1, 1]) {
      beam(Math.min(s * .62, s * .71), Math.max(s * .62, s * .71), IN.SZ0 - .1, ly(IN.SZ0 - .1) + .05, IN.SZ1, ly(IN.SZ1) + .05, .32, k(OAK, .6));                     // stringer
      beam(Math.min(s * .715, s * .785), Math.max(s * .715, s * .785), IN.SZ0 - .1, ly(IN.SZ0 - .1) + 1.0, IN.SZ1, ly(IN.SZ1) + 1.0, .075, k(OAK, .78));               // handrail, paler where a hand runs
      B(Math.min(s * .715, s * .785), Math.max(s * .715, s * .785), T + 6.7 + .925, T + 6.7 + 1.0, IN.SZ1, Z1, k(OAK, .78));
      for (let z = IN.SZ0 - .1; z < Z1; z += 1.1) { const zz = Math.min(z, Z1 - .08), yb = Math.min(ly(zz), T + 6.7); B(Math.min(s * .72, s * .78), Math.max(s * .72, s * .78), Math.max(F, yb - .1), yb + .95, zz - .03, zz + .03, k(OAK, .6)); }
      B(Math.min(s * .6, s * .76), Math.max(s * .6, s * .76), F, ly(-3.4) - .2, -3.48, -3.32, k(OAK, .58));                                                           // a post under each stringer
      B(Math.min(s * .66, s * .8), Math.max(s * .66, s * .8), T + 6.36, T + 6.58, IN.SZ1, Z1, k(OAK, .58));                                                           // the landing's bearers, let into the wall
    }
    B(-.8, .8, T + 6.58, T + 6.7, IN.SZ1, Z1, k(OAK, .7), k(OAK, .85));
    // --- what she opened the line with, hung in a row on the west wall, longest to shortest, each back on its own peg
    B(X0, X0 + .07, F + 2.02, F + 2.14, -6.5, -2.3, k(OAK, .7));
    const IR = k(IRON, 2.6), HND = k(OAK, .75), wx = X0 + .1;
    const peg = z => g.cyl([X0 + .06, Y(F + 2.07), Z(z)], [X0 + .2, Y(F + 2.085), Z(z)], .012, .012, 6, HND, HND);
    const helve = (z, ya, yb, r) => g.cyl([wx, Y(ya), Z(z)], [wx, Y(yb), Z(z)], r, r * .9, 7, HND, HND);
    const bit = (z, yc, zE, len, hP, hB, tP) => {                                                        // an axe head: the poll round the helve, drawn out to an edge
      B(wx - tP / 2, wx + tP / 2, yc - hP / 2, yc + hP / 2, z - .045, zE, IR);
      const xp = wx + tP / 2, xq = wx - tP / 2, xe = wx + .0015, xf = wx - .0015, z1 = zE + len, a = yc - hP / 2, b = yc + hP / 2, c = yc - hB * .62, d = yc + hB * .38, EDG = k(IRON, 6.5);
      q4([xe, c, z1], [xp, a, zE], [xp, b, zE], [xe, d, z1], IR); q4([xq, a, zE], [xf, c, z1], [xf, d, z1], [xq, b, zE], IR);
      q4([xf, d, z1], [xe, d, z1], [xp, b, zE], [xq, b, zE], IR); q4([xq, a, zE], [xp, a, zE], [xe, c, z1], [xf, c, z1], IR);
      B(wx - .004, wx + .004, c, d, z1 - .012, z1 + .001, EDG);                                           // the honed edge, bright
    };
    { let z = -2.75; const st = .68;
      id(6); B(wx - .003, wx + .003, F + .52, F + 1.93, z - .085, z + .085, IR); id(0); B(wx - .02, wx + .02, F + 1.93, F + 2.0, z - .11, z + .11, HND); B(wx - .02, wx + .02, F + .45, F + .52, z - .11, z + .11, HND); peg(z - .14); peg(z + .14);   // the long saw
      z -= st; id(6); g.cyl([wx, Y(F + .62), Z(z)], [wx, Y(F + 2.0), Z(z)], .017, .017, 7, IR, IR); B(wx - .012, wx + .02, F + .56, F + .64, z - .02, z + .02, IR); id(0); peg(z - .05); peg(z + .05);                                              // the bar
      z -= st; helve(z, F + .95, F + 1.9, .021); id(6); B(wx - .05, wx + .05, F + 1.885, F + 1.985, z - .105, z + .105, IR); B(wx - .056, wx + .056, F + 1.879, F + 1.991, z - .06, z + .06, k(IRON, 2.)); id(0); peg(z - .14); peg(z + .14);                                                                                // the sledge
      z -= st; helve(z, F + 1.06, F + 1.92, .019); id(6); bit(z, F + 1.90, z + .035, .17, .075, .15, .04); id(0); peg(z - .09); peg(z + .24);                                                                             // the felling axe
      z -= st; helve(z, F + 1.5, F + 1.93, .017); id(6); bit(z, F + 1.905, z + .028, .11, .055, .10, .03); id(0); peg(z - .08); peg(z + .17);                                                                             // the hatchet
      z -= st; helve(z, F + 1.64, F + 1.9, .016); g.cyl([wx, Y(F + 1.93), Z(z - .11)], [wx, Y(F + 1.93), Z(z + .11)], .055, .055, 9, HND, k(CUTF, .7)); peg(z - .15); peg(z + .15); }                                                      // the mallet
    // --- the stakes she set the line out with, by the door: blunt ends up, a band of red on each, the cord still wound on the last
    for (let j = 0; j < 8; j++) { const z = -.28 - j * .085 + r2(-.012, .012), xb = X0 + .42 + r2(-.07, .07), yt = F + 1.22 + r2(-.06, .06), a = [xb, Y(F), Z(z)], b = [X0 + .04, Y(yt), Z(z + r2(-.03, .03))];
      g.cyl(a, b, .012, .027, 6, k(CUTF, r2(.55, .75)), k(CUTF, .8)); const m = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      g.cyl(m(.93), m(1.002), .029, .029, 6, [.62, .09, .05], [.62, .09, .05]);
      if (j === 7) g.cyl(m(.45), m(.6), .05, .05, 9, [.62, .54, .36], [.5, .43, .3]); }
    // --- under the window: a bench of thick plank, one stool, the long straightedge
    B(4.0, 6.2, F + .86, F + .94, -.55, .34, k(OAK, .7), k(OAK, .95)); for (const x of [4.1, 6.1]) for (const z of [-.45, .24]) B(x - .06, x + .06, F, F + .86, z - .06, z + .06, k(OAK, .6));
    B(4.25, 6.05, F + .94, F + .953, -.2, -.13, k(CUTF, .85));
    B(4.82, 5.18, F + .44, F + .485, -1.28, -.92, k(OAK, .8), OAK); for (const [x, z] of [[4.87, -1.23], [5.13, -1.23], [4.87, -.97], [5.13, -.97]]) B(x - .025, x + .025, F, F + .44, z - .025, z + .025, k(OAK, .6));
    // --- her drawing of this mountain, pinned to the east wall beside the window
    { const x = X1 - .012, za = -2.05, zb = -1.05, ya = F + 1.02, yb = F + 2.34, n = [-1, 0, 0], c = [.80, .76, .66], V = (z, y, u, v) => g.v([x, Y(y), Z(z)], n, c, [8, 0], [u, v, 0]);
      V(za, ya, 0, 0); V(zb, ya, 1, 0); V(zb, yb, 1, 1); V(za, ya, 0, 0); V(zb, yb, 1, 1); V(za, yb, 0, 1);
      id(6); for (const z of [za + .03, zb - .03]) for (const y of [ya + .03, yb - .03]) B(x - .006, x, y - .009, y + .009, z - .009, z + .009, IR); }
    id(0);
  }
}

// fragment body for everything built with Geo (steps, stumps, timber, house). uv.x carries the material id.
// LEGACY is what the poster page draws with (analytic only); DETAIL uses the generated surface maps and is what you walk through.
const LEGACY = `      if (vUv.x < .5) {                           // sawn and split wood
        alb = vC*(.74+.52*noise(vec2(vP.x*1.6, (vP.y+vP.z)*34.)))*(.85+.3*noise(vP.xz*9.+vP.y*7.));
      } else if (vUv.x < 1.5) {                   // laid stone: uneven courses, each block its own grey
        wrap = .32;
        float rw = w/.46 + .25*noise(vec2(u*.4, w*.3)); float row = floor(rw), fr = fract(rw);
        float uu = u/(.62+.55*hash(vec2(row,3.))) + hash(vec2(row,7.))*9.; float cell = floor(uu), fu = fract(uu);
        float hb = hash(vec2(cell,row));
        alb = vC*mix(vec3(.62,.60,.58), vec3(1.25,1.18,1.05), hb)*(.8+.4*noise(vec2(u,w)*5.))*(.9+.2*noise(vec2(u,w)*31.));
        alb = mix(alb, vec3(.20,.24,.10), smoothstep(.62,.9,noise(vec2(u,w)*.9+3.))*smoothstep(8.,0.,yy)*.6*(1.-flat_*.5));      // moss low down
        alb *= mix(1., .62, flat_);                                                   // trodden flags are darker than the wall faces
        float joint = min(min(fr,1.-fr)*.85, min(fu,1.-fu)*1.4);
        ao *= mix(.3, 1., smoothstep(.03,.13,joint)); alb *= .92+.16*hash(vec2(cell*3.1,row*1.7));
      } else if (vUv.x < 2.5) {                   // boards
        wrap = .32;
        float bd = u/mix(.62,.31,flat_); float cell = floor(bd), fb = fract(bd);
        alb = vC*(.7+.7*hash(vec2(cell,1.)))*(.85+.3*noise(vec2(u*9., w*.7)))*(.85+.3*noise(vec2(u*40., w*1.5)));
        ao *= mix(.3, 1., smoothstep(.0,.10,min(fb,1.-fb)));
      } else if (vUv.x < 3.5) {                   // split shakes
        wrap = .32;
        float rw = fract(vP.y/.55); alb = vC*(.7+.6*hash(vec2(floor(vP.y/.55), floor(vP.z/.4+hash(vec2(floor(vP.y/.55),2.))))))*mix(.6,1.,smoothstep(0.,.25,rw));
      } else {                                    // stone treads of the stair, split by hand
        alb = vC*(.82+.36*noise(vP.xz*3.1))*(.88+.24*noise(vP.xz*27.+vP.y*19.));
        alb = mix(alb, alb*vec3(.55,.52,.48), smoothstep(.55,.8,noise(vP.xz*1.3+9.))*.5);
        alb = mix(alb, vec3(.16,.21,.08), smoothstep(.95,1.3,abs(vP.x))*smoothstep(.45,.75,noise(vP.xz*2.1+1.))*.7);    // moss creeping in from the ends
      }
`;
const DETAIL = `      vec3 an = abs(n); vec2 q = an.y > .7 ? vP.xz : (an.z > an.x ? vP.xy : vP.zy);
      vec2 guv = q, gsl = vec2(0.);                // which map coordinates and slope the surface relief comes from
      if (vUv.x < .5) {                           // timber: logs with the bark on, sawn ends, squared posts and beams
        if (vA.z > 1.75) {
          if (vA.z < 2.5) {                       // bark
            guv = vA.xy*vec2(1., .55); vec4 s = texture2D(tBark, guv);
            alb = vC*(.25+1.25*s.r)*mix(vec3(.8,.86,.95), vec3(1.12,1.,.86), s.g);
            alb = mix(alb, vec3(.20,.23,.15)*(.6+.8*s.r), smoothstep(.55,.8,texture2D(tRock, guv*.21).r*.6+s.g*.35)*.55);     // lichen on the plates
            ao *= .35+.65*smoothstep(.05,.55,s.g); gsl = (s.ba-.5)*5.;
            if (vUv.y > .25) {                    // a stump's foot: moss low on the bark, earth and damp where it meets the ground
              float hg = vUv.y - 1.; vec4 sm = texture2D(tRock, vP.xz*.9);
              float mo = smoothstep(.66,.86, sm.g*.6 + s.g*.25 + smoothstep(.4,0.,hg)*.32)*smoothstep(-.02,.03,hg);
              alb = mix(alb, vec3(.045,.066,.022)*(.5+1.1*sm.r)*mix(vec3(1.), vec3(1.3,1.2,.7), smoothstep(.6,.9,sm.b)), mo*.8);
              float so = smoothstep(.075, -.01, hg + (sm.r-.5)*.09);
              alb = mix(alb, vec3(.055,.042,.030)*(.5+1.1*sm.r), so*.9);
              ao *= mix(.4, 1., smoothstep(-.03,.16,hg)); gsl *= 1.-.6*so;
            }
          } else {                                // squared timber: grain runs the long way
            vec3 ax = vA.x < .5 ? vec3(1.,0.,0.) : (vA.x < 1.5 ? vec3(0.,1.,0.) : vec3(0.,0.,1.));
            vec3 acv = cross(n, ax); float endg = 1.-smoothstep(.2,.5,dot(acv,acv));
            guv = mix(vec2(dot(vP,acv)*2. + vA.y*3.7, dot(vP,ax)*.5 + vA.y*5.3), q*vec2(3.,.4)+vA.y, endg);
            vec4 s = texture2D(tWood, guv);
            vec4 wv = texture2D(tRock, q*.21+vA.y*3.);
            alb = vC*(.3+.95*s.r)*(.8+.4*wv.r)*mix(1., .7, endg);
            float grey = smoothstep(.3,.7,wv.g*.6+s.g*.5) * .75;
            alb = mix(alb, vec3(dot(alb,vec3(.33)))*vec3(.92,.95,1.0)*1.05, grey);                                         // silvered where the weather gets at it
            alb *= mix(.62, 1., smoothstep(0., .5, yy - 2.65 + wv.r*.3));                                 // dark at the foot from rain splash
            float dr = step(abs(vP.x),1.5)*step(abs(lz-1.09),.05)*step(.5,n.z)*uWalk;                     // the door leaves
            float hd = length(vec2(abs(vP.x)-.30, yy-${(HOUSE.T + 1.52).toFixed(2)})/vec2(.30,.50));
            alb = mix(alb, alb*vec3(.50,.44,.38), dr*(1.-smoothstep(.25,1.,hd + (wv.g-.5)*.5))*.7);        // darkened where hands push it
            float kick = dr*(1.-smoothstep(${(HOUSE.T + .3).toFixed(2)},${(HOUSE.T + 1.0).toFixed(2)},yy + (wv.r-.5)*.5));
            alb = mix(alb, vec3(dot(alb,vec3(.33)))*vec3(1.25,1.22,1.18)+.012, kick*(.35+.5*smoothstep(.45,.7,s.r)));   // scuffed pale and dusty at the foot
            alb *= 1.-.5*dr*smoothstep(.62,.8,texture2D(tRock, vec2(vP.x*.9, yy*.08)+vA.y).g)*step(.3,wv.r);     // rain streaks
            ao *= .6+.4*s.g; gsl = (s.ba-.5)*3.5;
          }
        } else if (vA.z > .5) {                   // end grain: rings, heart, drying cracks, the marks of the cut
          vec2 e = vA.xy; float sd = fract(vA.z)*2.; vec4 t1 = texture2D(tRock, e*.7+sd*5.), t2 = texture2D(tRock, e*3.1+sd);
          vec2 ec = e + vec2(.03,-.02)*sin(sd*40.) + (t1.rg-.5)*.03; float rad = length(ec*vec2(1., 1.1));
          float ring = rad*(95.+40.*sd) + t1.g*5.; float fw = fwidth(ring);
          float late = smoothstep(.5,.92,fract(ring))*(1.-smoothstep(.94,1.,fract(ring)))*(1.-smoothstep(.35,.9,fw));
          alb = vC*(1.-.42*late)*(.72+.5*t2.r)*mix(vec3(.72,.56,.44), vec3(1.), smoothstep(.02,.13+.1*sd,rad));
          float ang = atan(ec.y, ec.x);
          float ck = abs(fract(ang*.95+sd*3.+ (t1.r-.5)*.25)-.5); float crack = (1.-smoothstep(.0,.012+.03*rad,ck*rad*6.))*smoothstep(.01,.06,rad)*step(.35,hash(vec2(floor(ang*.95+sd*3.+.0),sd)));
          alb *= 1.-.8*crack;
          float sa = sd*6.; vec2 dr = vec2(cos(sa), sin(sa)); float kf = dot(e,dr)*26.+t1.g*1.5;                     // saw kerf lines
          float kerf = smoothstep(.3,.5,abs(fract(kf)-.5))*(1.-smoothstep(.3,.8,fwidth(kf)));
          alb *= .93+.12*kerf; gsl = dr*(kerf-.5)*.5 + (t2.ba-.5)*1.2; guv = e;
          alb = mix(alb, alb*vec3(.55,.56,.52), smoothstep(.45,.75,t1.r*.7+texture2D(tRock,e*.25+sd).g*.5)*.7);         // weather and dirt
          ao *= 1.-.5*crack;
        } else if (n.y < -.5) {                   // the porch ceiling: boards laid over the rafters, running front to back
          float bd = vP.x/.165, cell = floor(bd), fb = fract(bd), hc = hash(vec2(cell,5.)), edge = min(fb,1.-fb)*.165;
          guv = vec2(vP.x*2.+hc*7.3, vP.z*.5+hc*5.1); vec4 s = texture2D(tWood, guv); vec4 s2 = texture2D(tRock, vP.xz*.3);
          alb = vC*(.65+.6*hc)*(.35+.95*s.r)*(.8+.4*s2.r); alb *= mix(.12, 1., smoothstep(.0015,.005,edge));
          alb = mix(alb, alb*vec3(.5,.5,.52), smoothstep(.55,.75,s2.g)*.6);                                   // old damp
          ao *= .55+.45*smoothstep(0.,.02,edge); gsl = (s.ba-.5)*3.;
        } else {
          vec4 s = texture2D(tWood, q*vec2(2.,.5)); alb = vC*(.5+.75*s.r); gsl = (s.ba-.5)*3.; guv = q*vec2(2.,.5);
        }
      } else if (vUv.x < 1.5) {                   // laid stone: uneven courses, each block its own grey, mortar set back
        wrap = .2;
        guv = q/3.2 + (an.y > .7 ? vec2(.37,.11) : vec2(0.)); vec4 s = texture2D(tWall, guv); vec4 s2 = texture2D(tRock, q*.9);
        float st = smoothstep(.13,.22,s.g);
        vec3 stone = vC*(.25+1.2*s.r)*(.8+.4*s2.r)*mix(vec3(.93,.97,1.05), vec3(1.07,1.,.90), smoothstep(.5,1.5,s.r*2.));
        stone = mix(stone, vec3(dot(stone,vec3(.33)))*vec3(.94,.98,1.04), .45*uWalk);                             // grey mountain stone, not sandstone
        vec4 s4 = texture2D(tRock, q*.07+.3);
        stone *= mix(1., .62+.6*s4.r, uWalk);                                                                    // weather across the whole wall, not block by block
        stone = mix(stone, stone*vec3(.50,.52,.50), uWalk*smoothstep(.5,.75,s4.g)*smoothstep(${(HOUSE.T + 2.2).toFixed(2)},${(HOUSE.T + 4.8).toFixed(2)},yy + (s4.r-.5)*2.)*(1.-flat_)*.8);   // damp running down from under the eave
        alb = mix(vC*vec3(.44,.42,.385)*(.55+.5*s.r)*(.55+.9*s2.r)*mix(1., .62+.6*s4.r, uWalk), stone, st);
        float ms = smoothstep(.55,.8,texture2D(tRock, q*.11+.6).r*.75 + (1.-st)*.12 + smoothstep(1.2,-1.,yy)*.15)*smoothstep(6.,0.,yy)*(1.-flat_*.4);
        alb = mix(alb, vec3(.085,.115,.045)*(.6+.9*s2.r), ms*.75);                           // moss low down, thickest in the joints
        alb *= mix(1., .62, flat_);                                                   // trodden flags are darker than the wall faces
        ao *= .72+.28*smoothstep(.06,.34,s.g); gsl = (s.ba-.5)*5. + (s2.ba-.5)*2.2*st;
      } else if (vUv.x < 2.5) {                   // boards: seams, butt joints, nail heads
        wrap = .15;
        float bwid = mix(.31,.19,flat_), bd = u/bwid, cell = floor(bd), fb = fract(bd), hc = hash(vec2(cell,1.));
        guv = vec2(u*2.+hc*7.3, w*.5+hc*5.1); vec4 s = texture2D(tWood, guv); vec4 s2 = texture2D(tRock, vec2(u,w)*.35);
        alb = vC*(.72+.55*hc)*(.3+1.05*s.r)*mix(vec3(1.08,1.,.9), vec3(.86,.9,.96), s2.g); alb = mix(alb, vec3(dot(alb,vec3(.33)))*vec3(.94,.96,1.), smoothstep(.35,.75,s2.r*.6+hc*.5)*.6);
        alb = mix(alb, alb*vec3(.6,.62,.66), flat_*smoothstep(.35,.7,s2.r)*.6);                                           // worn grey where feet go
        float edge = min(fb,1.-fb)*bwid, pw = fwidth(u);
        float jl = w/2.7 + hc*9.; float je = min(fract(jl),1.-fract(jl))*2.7;
        float gap = min(edge - .0035, je - .003);
        float seam = smoothstep(0., pw+.002, gap);
        alb *= mix(.08, 1., seam); ao *= .45+.55*smoothstep(0.,.03,min(edge,je));
        gsl = (s.ba-.5)*4.; gsl.x += (fb<.5?-1.:1.)*(1.-smoothstep(0.,.014,edge))*1.3;
        float nr = fract(w/.62 + .5); vec2 nd = vec2((abs(fb-.5)-.27)*bwid, (nr-.5)*.62); float dn = length(nd);
        float dn2 = length(vec2((abs(fb-.5)-.27)*bwid, je-.035)); dn = min(dn, dn2);
        float nail = 1.-smoothstep(.0065, .0065+pw, dn);
        alb = mix(alb, alb*vec3(.5,.36,.26), (1.-smoothstep(.006,.035,length(vec2(nd.x*1.6, max(nd.y,0.)*.35+min(nd.y,0.)*3.))))*.55*(1.-flat_));   // rust run under each nail
        alb = mix(alb, vec3(.07,.06,.055)*(1.+1.5*smoothstep(.005,.0,dn)), nail);
      } else if (vUv.x < 3.5) {                   // split shakes
        wrap = .32;
        float row = floor(vP.y/.55), rw = fract(vP.y/.55); float sc = vP.z/.4+hash(vec2(row,2.))*3.; float hs = hash(vec2(row, floor(sc)));
        guv = vec2(vP.z*2.+hs*5., vP.y*.9+hs*3.); vec4 s = texture2D(tWood, guv);
        alb = vC*(.7+.6*hs)*mix(.6,1.,smoothstep(0.,.25,rw))*(.55+.75*s.r)*smoothstep(0.,.02,min(fract(sc),1.-fract(sc))*.4+.004);
        gsl = (s.ba-.5)*3.;
      } else if (vUv.x < 5.5) {                   // stone treads of the stair, split by hand
        wrap = .12;
        vec2 o = vC.rg*37.; guv = q*.5+o; vec4 s = texture2D(tRock, guv), s2 = texture2D(tRock, q*2.3+o.yx), s3 = texture2D(tRock, q*.19+o.yx*.7);
        float hueK = fract(vC.r*91.7), topf = smoothstep(.45,.75,n.y);
        alb = vC*mix(vec3(.176,.178,.180), vec3(.190,.176,.154), hueK)*(.30+1.45*s.r)*(.55+.9*s2.r);        // grey to grey-brown, every stone its own
        alb *= mix(.55, 1.08, smoothstep(.3,.62,s3.g));                                                      // darker mineral bands through the block
        alb = mix(alb, alb*vec3(1.16,.98,.78), smoothstep(.55,.78,s3.r*1.6-.2*s.g)*.4);                       // iron staining
        alb = mix(alb, vec3(.150,.158,.135)*(.7+.6*s2.r), smoothstep(.58,.66,s2.g)*smoothstep(.45,.62,s3.b)*.6);   // pale crust lichen in spots
        float rim = vA.x*mix(.5, 1., topf)*(.35+.65*smoothstep(.30,.62,texture2D(tRock, vP.xz*.31+o).g + (s3.r-.5)*.4));   // moss and earth take some edges and leave others bare
        float lowf = texture2D(tRock, vP.xz*.09).r;
        vec4 dd = texture2D(tDirt, vP.xz/1.9 + o);
        float mud = smoothstep(.62,.9, rim*.6 + (1.-s.g)*.5 + lowf*.4 + (dd.a-.5)*.2)*topf;
        alb = mix(alb, vec3(.055,.042,.030)*(.4+1.3*dot(dd.rgb,vec3(.33))), mud*.8);                                                          // trodden earth and needles lying in the hollows and along the edges
        alb = mix(alb, vec3(.040,.030,.021)*(.6+.8*s2.r), smoothstep(.5,.95,rim+(s.g-.5)*.5)*.75);                         // wet earth packed into the edges
        float ms = smoothstep(.56,.86, rim*.42 + lowf*.5 + (1.-s.g)*.25 + s2.g*.12);
        alb = mix(alb, vec3(.030,.047,.016)*(.5+1.1*s2.r)*mix(vec3(1.), vec3(1.3,1.2,.75), smoothstep(.6,.9,s2.g)), ms*.85);   // moss in the seams and on the ends
        alb *= mix(.8, 1., topf);                                                                             // the faces stay damp
        ao *= (.5+.5*smoothstep(.1,.5,s.g))*mix(1., .55, smoothstep(.3,1.,rim));
        alb = mix(vC*(.12+.62*s.r)*(.62+.66*s2.r)*vec3(.94,.97,1.03), alb, uWalk);                           // from the poster's distance the line stays as pale as it was
        gsl = ((s.ba-.5)*4.5 + (s2.ba-.5)*3.)*mix(.45, 1., step(.5, n.y));
      } else {                                    // forged iron
        vec4 s = texture2D(tRock, q*4.); alb = vC*(.6+.9*s.r); alb = mix(alb, vec3(.16,.075,.04), smoothstep(.55,.8,texture2D(tRock,q*1.3).r)*.5); gsl = (s.ba-.5)*2.5; iron = 1.;
      }
      n = bumpN(n, guv, gsl);
`;
export function solidFrag(HPAD, SZ, bounce, detail) {
  const T = HOUSE.T;
  return `
    uniform float uDoor;
    vec3 hnrm(vec3 v){ float l = dot(v,v); return (l > 1e-16 && l < 1e30) ? v*inversesqrt(l) : vec3(0.,1.,0.); }
    void main(){
      vec3 n = hnrm(vN);
      vec3 alb = vC; float ao = .9, wrap = 0., iron = 0.;
      float yy = vP.y - ${HPAD.toFixed(2)}, lz = vP.z - (${SZ.toFixed(1)});
      float flat_ = step(.7, n.y);
      float u = mix(vP.x*abs(n.z) + vP.z*abs(n.x), vP.x, flat_), w = mix(yy, vP.z, flat_);
      float rs = length(vP.xz - vec2(0., ${SZ.toFixed(1)}));
      float inr = uWalk*max(step(${IN.X0 - .06},vP.x)*step(vP.x,${IN.X1 + .06})*step(${IN.Z0 - .06},lz)*step(lz,${IN.Z1 + .06})*step(${(T + .2).toFixed(2)},yy)*step(yy,${(T + IN.C + .2).toFixed(2)}),
                            step(abs(vP.x),1.96)*step(${IN.Z1},lz)*step(lz,1.56)*step(${(T + 6.5).toFixed(2)},yy)*step(yy,${(T + 9.4).toFixed(2)}));      // inside the room
      if (vUv.x > 6.5 && vUv.x < 7.5) {           // daylight itself: the slit in the roof; the line between the door leaves, which breathes a little while they are shut
        vec3 e = vUv.y < .5 ? vC*9.*uWalk : vC*uWalk*(1.-uDoor)*(.9+.5*sin(uT*1.7))*smoothstep(30.,6.,length(vP-camPos));
        gl_FragColor = vec4(fogged(e, vP),1.); return;
      }
      if (vUv.x > 3.5 && vUv.x < 4.5) {           // glass with the room lit behind it
        vec3 vd = hnrm(vP-camPos); float fr = pow(clamp(1.-abs(dot(vd,n)),0.,1.),3.);
        float fz = step(.5, abs(n.z)), a0 = mix(vP.z, vP.x, fz), ra = mix(vd.z, vd.x, fz), ri = max(-dot(vd,n), .02);     // the room behind the glass, seen in depth
        float up = step(${(T + 4.8).toFixed(2)}, yy), yf = ${HPAD.toFixed(2)} + mix(${(T + .25).toFixed(2)}, ${(T + 5.0).toFixed(2)}, up), yc = yf + mix(4.3, 3.4, up);
        float ac = (floor(a0/8.+.5))*8., tb = 5.2/ri, ty = ((vd.y > 0. ? yc : yf) - vP.y)/(abs(vd.y) < 1e-4 ? 1e-4 : vd.y), tl = ((ra > 0. ? ac+4. : ac-4.) - a0)/(abs(ra) < 1e-4 ? 1e-4 : ra);
        float tt = min(tb, min(ty, tl)); vec3 h = vec3(a0 + ra*tt, vP.y + vd.y*tt, ri*tt);
        vec3 wn, wc; vec2 wq;
        if (tt == tb) { wn = vec3(0.,0.,-1.); wq = h.xy; float shelf = step(.5, fract(h.y*1.7))*step(hash(vec2(floor(h.x*1.1), floor(h.y*1.7))), .55); wc = mix(vec3(.50,.36,.22), vec3(.16,.10,.06), shelf)*(.7+.6*hash(vec2(floor(h.x*9.), floor(h.y*1.7)))*shelf); }
        else if (tt == ty) { wn = vec3(0., vd.y > 0. ? -1. : 1., 0.); wq = h.xz; wc = vd.y > 0. ? vec3(.30,.20,.12)*(.5+.5*step(.12, fract(h.x*.9))) : vec3(.34,.22,.13)*(.75+.25*hash(vec2(floor(h.x*5.), 1.))); }
        else { wn = vec3(ra > 0. ? -1. : 1., 0., 0.); wq = h.zy; wc = vec3(.46,.34,.22)*(.8+.2*step(.5, fract(h.y*2.))); }
        wc *= .75+.5*noise(wq*3.);
        vec3 lamp = vec3(ac + 1.6*sin(ac*1.3+1.), yf + 2.05, 2.6), L = lamp - h; float ld = max(dot(L,L), 1e-4);
        vec3 g = wc*vec3(1.,.66,.36)*(.10 + 5.5*max(dot(wn, L*inversesqrt(ld)), 0.)/(1.+ld*.55));
        vec3 pc = vec3(a0, vP.y, 0.) - lamp, rdl = vec3(ra, vd.y, ri); float tcl = clamp(-dot(pc, rdl), 0., tt); vec3 cl = pc + rdl*tcl;
        g += vec3(1.,.72,.40)*(3.5*exp(-dot(cl,cl)*30.) + .25*exp(-dot(cl,cl)*2.5));                            // the lamp and the air round it
        g *= .55+.45*vC.r;
        if (uWalk < .5) {                                                               // the poster keeps its windows exactly as they were
          float v = noise(vec2(u*.9, yy*.8)+3.), v2 = noise(vec2(u*3.1, yy*2.3)+11.);
          float shelf = smoothstep(.35,.5,noise(vec2(u*.7+5., floor(yy*1.6)*3.7)));
          g = vC*(1.15 + 1.5*v) * (.55+.45*v2) * mix(.62, 1., shelf);
          g += vec3(1.,.8,.5)*1.6*smoothstep(.78,.95,noise(vec2(u*.55, yy*.6)+7.));
          g = mix(g, vec3(.30,.38,.46), fr*.6);
        } else g = mix(g, vec3(.30,.38,.46)*.9, fr*.6 + .04);
        gl_FragColor = vec4(fogged(g, vP),1.); return;
      }
${detail ? `      if (vUv.x > 7.5) {                         // her drawing: the whole mountain in pencil contours, and one ruled line in ink from the foot to the house
        vec2 p = vA.xy; vec4 s = texture2D(tRock, p*1.3);
        alb = vec3(.80,.76,.66)*(.86+.2*s.r);
        vec2 c0 = (p - vec2(.5,.80))*vec2(1.25,1.); float f = length(c0) + .12*(texture2D(tRock, p*.23+.2).r-.5) + .012*(s.g-.5);
        float rg = f*13., lw = fwidth(rg)*1.2 + .02; float ring = (1.-smoothstep(lw*.5, lw, abs(fract(rg)-.5)))*step(f,.69)*step(.04,f);
        alb = mix(alb, vec3(.30,.29,.28), ring*.55);
        float ln = (1.-smoothstep(.0035,.0055,abs(p.x-.5)))*step(.10,p.y)*step(p.y,.80);
        float hs = step(max(abs(p.x-.5), abs(p.y-.812)),.013);
        alb = mix(alb, vec3(.035,.03,.03), max(ln,hs));
        alb *= .7+.3*smoothstep(0.,.03,min(min(p.x,1.-p.x),min(p.y,1.-p.y)));
      } else {
` + DETAIL.replace('float grey = smoothstep(.3,.7,wv.g*.6+s.g*.5) * .75;', 'float grey = smoothstep(.3,.7,wv.g*.6+s.g*.5) * .75 * (1.-.8*inr);').replace('alb *= mix(.62, 1., smoothstep(0., .5, yy - 2.65 + wv.r*.3));', 'alb *= mix(mix(.62, 1., inr), 1., smoothstep(0., .5, yy - 2.65 + wv.r*.3));').replace('alb = mix(alb, vec3(.085,.115,.045)*(.6+.9*s2.r), ms*.75);', 'alb = mix(alb, vec3(.085,.115,.045)*(.6+.9*s2.r), ms*.75*(1.-inr));').replace('*(1.-flat_)*.8);   // damp running down', '*(1.-flat_)*.8*(1.-inr));   // damp running down') + `      }
` : LEGACY}
      if (inr > .5) {                             // the room's own light: noon through the slit as one sheet, the openings as soft lamps the size of themselves, the rest what the timber throws back
        float up = ${(T + IN.C).toFixed(2)} - yy, zc = lz - up*${IN.COT.toFixed(4)}, pen = ${IN.SLW} + up*.007;
        float slit = (1.-smoothstep(pen*.55, pen*1.35 + .012, abs(vP.x)))*smoothstep(${IN.SL0}, ${IN.SL0 + .12}, zc)*(1.-smoothstep(${IN.SL1 - .12}, ${IN.SL1}, zc));
        vec3 c = alb*vec3(1.,.95,.84)*sunI*.62*max(dot(n,sunDir),0.)*slit;
        float bx = abs(vP.x);
        c += alb*vec3(1.,.80,.55)*sunI*.075/(1.+bx*bx*.16)*(.62-.38*n.y)*ao;                                 // thrown back off the lit treads and floor
        vec3 lp = vec3(vP.x, yy, lz); vec3 sky = vec3(.66,.76,.90)*ambI*2.6 + vec3(1.,.88,.66)*sunI*.035;
        vec3 L; float d2, e = 0.;
        L = vec3(0., ${(T + 1.75).toFixed(2)}, .42) - lp; d2 = max(dot(L,L), 1e-3); L *= inversesqrt(d2); e += uDoor*8.7*max(dot(n,L),0.)*max(L.z,0.)/(3.14*d2 + 8.7);
        L = vec3(5.1, ${(T + 2.27).toFixed(2)}, .42) - lp; d2 = max(dot(L,L), 1e-3); L *= inversesqrt(d2); e += 6.5*max(dot(n,L),0.)*max(L.z,0.)/(3.14*d2 + 6.5);
        L = vec3(0., ${(T + 8.0).toFixed(2)}, .42) - lp; d2 = max(dot(L,L), 1e-3); L *= inversesqrt(d2); e += 9.9*max(dot(n,L),0.)*max(L.z,0.)/(3.14*d2 + 9.9);
        c += alb*sky*e*(.4+.6*ao);
        vec3 S = vec3(-vP.x, up + .3, 0.); float dS = max(dot(S,S), 1e-3);
        c += alb*vec3(.72,.80,.92)*ambI*1.5*max(dot(n, S*inversesqrt(dS)), 0.)/(1.+dS*.05)*ao;               // the slit is also a strip of sky
        c += alb*mix(vec3(.34,.27,.21), vec3(.36,.42,.50), n.y*.5+.5)*ambI*.80*ao;                             // what is left once the light has been round the room
        if (iron > .5) { vec3 vd = hnrm(vP-camPos); c += vec3(.42,.50,.60)*ambI*(.05+.55*pow(clamp(1.-max(dot(-vd,n),0.),0.,1.),3.)); }    // what sky the room holds, on forged iron
        gl_FragColor = vec4(fogged(c, vP),1.); return;
      }
      float por = (1.-smoothstep(9.5,11.5,abs(vP.x)))*smoothstep(.9,1.1,lz)*(1.-smoothstep(5.6,6.6,lz))*(1.-smoothstep(${(T + 4.4).toFixed(2)},${(T + 4.9).toFixed(2)},yy))*step(${(T - .1).toFixed(2)},yy)*uWalk;
      float pd = max(6.4 - lz, .25), pdb = max(7.4 - lz, .5), phh = clamp(${(T + 3.7).toFixed(2)} - yy, .03, 4.), py = max(yy - ${T.toFixed(2)}, .02);
      float skyv = n.y > .5 ? 1.1*(1. - pd/sqrt(pd*pd+phh*phh)) : (n.y < -.5 ? .05 : .9*phh/sqrt(phh*phh+pd*pd));       // how much sky each surface sees out under the eave
      float bnc = n.y > .5 ? 0. : (n.y < -.5 ? .5*(1. - pdb/sqrt(pdb*pdb+py*py)) : .5*py/sqrt(py*py+pdb*pdb)*(.3+.7*max(n.z,0.)));   // and how much of the sunlit terrace
      skyv *= mix(1., .45+.55*smoothstep(0.,.3,py), step(n.y,.5));                                                           // the foot of the wall sits in its own shade
      float door = step(abs(vP.x),1.5)*step(lz,1.2)*step(yy,${(T + 3.15).toFixed(2)});
      skyv *= mix(1., (.5+.5*smoothstep(0.,.22,1.5-abs(vP.x)))*(.5+.5*smoothstep(0.,.35,${(T + 3.15).toFixed(2)}-yy)), door);   // the door stands back in its frame
      ao *= mix(1., clamp(skyv, .05, 1.), por);
      vec3 c = shade(alb, n, vP, ao, wrap);
      c += alb*vec3(1.,.84,.60)*sunI*.085*bnc*por;                                                                           // light thrown in off the terrace
      if (iron > .5) { vec3 vd = hnrm(vP-camPos); vec3 rf = reflect(vd, n); c += mix(vec3(.02,.03,.03), vec3(.40,.50,.62), smoothstep(-.2,.6,rf.y))*ambI*(.10+.5*pow(clamp(1.-max(dot(-vd,n),0.),0.,1.),4.)); }   // dull sky sheen on forged iron
      c += alb*vec3(1.,.84,.58)*sunI*${bounce.toFixed(3)}*(.25+.75*max(n.z,0.))*(1.-smoothstep(32.,44.,rs))*smoothstep(-14.,4.,yy);   // light thrown back up off the sunlit ground
      // window light on the porch: each lit window is a soft lamp the size of itself
      if (por > .01 || (abs(vP.x) < 12.5 && lz > .9 && lz < 9.)) {
        float sx = vP.x < 0. ? -1. : 1.;
        vec3 L1 = vec3(sx*5.1, ${(HPAD + T + 2.25).toFixed(2)}, ${(SZ + 1.1).toFixed(2)}) - vP, L2 = vec3(sx*10.2, ${(HPAD + T + 2.25).toFixed(2)}, ${(SZ + 1.1).toFixed(2)}) - vP;
        float d1 = max(dot(L1,L1), 1e-4), d2 = max(dot(L2,L2), 1e-4);
        float w1 = max(dot(n, L1)*inversesqrt(d1), 0.)*max(-L1.z, 0.)*inversesqrt(d1)/(d1+2.2)*3.6 + max(dot(n, L2)*inversesqrt(d2), 0.)*max(-L2.z, 0.)*inversesqrt(d2)/(d2+1.5)*1.7;
        c += alb*vec3(1.,.60,.28)*w1*mix(.45, 1., uWalk);
      }
      gl_FragColor = vec4(fogged(c, vP),1.);
    }`;
}
