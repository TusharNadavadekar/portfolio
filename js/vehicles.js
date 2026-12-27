/* Side-view silhouettes, drawn facing right. Origin = middle of the vehicle on
   the ground (or waterline / flight line). dist = distance travelled in units. */
const VEHICLES = (() => {
  "use strict";
  const TAU = Math.PI * 2;
  const cache = new Map();
  const P = (d) => { if (!cache.has(d)) cache.set(d, new Path2D(d)); return cache.get(d); };
  const FIRE = "#ff6a2b";

  function kit(c, F, B) {
    const k = {
      F, B, c,
      fill(d, col = F) { c.fillStyle = col; c.fill(P(d)); },
      line(d, w = 2, col = F) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = "round"; c.stroke(P(d)); },
      dot(x, y, r, col = F) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); },
      ring(x, y, r, w, col = F) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); },
      rect(x, y, w, h, r = 0, col = F) { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); },
      limb(pts, w) { c.strokeStyle = F; c.lineWidth = w; c.lineCap = c.lineJoin = "round"; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); },
      wheel(x, r, dist, spokes = 5, arch = 0) {
        if (arch) k.dot(x, -r, r + arch, B);
        k.dot(x, -r, r); k.dot(x, -r, r * .66, B);
        c.strokeStyle = F; c.lineWidth = r * .13; c.beginPath();
        for (let i = 0; i < spokes; i++) { const a = dist / r + i * TAU / spokes; c.moveTo(x, -r); c.lineTo(x + Math.cos(a) * r * .7, -r + Math.sin(a) * r * .7); }
        c.stroke(); k.dot(x, -r, r * .2);
      },
      rider(hip, sh, head, elbow, hand, knee, foot) {
        k.limb([hip, knee, foot], 9); k.limb([foot, [foot[0] + 9, foot[1] + 1]], 6);
        k.limb([hip, sh], 16);
        c.strokeStyle = B; c.lineWidth = 11; c.beginPath(); c.moveTo(sh[0] + 2, sh[1] + 3); c.lineTo(...elbow); c.lineTo(...hand); c.stroke();
        k.limb([[sh[0] + 2, sh[1] + 3], elbow, hand], 7);
        k.dot(head[0], head[1], 11.5);
        k.line(`M${head[0] + 2} ${head[1] - 2}L${head[0] + 11} ${head[1] - 1}`, 5, B);
      }
    };
    return k;
  }

  return {
    // hiker: boots, trekking poles, expedition pack
    walk: { len: 80, draw(k, dist) {
      const { c } = k, a = dist / 92 * TAU, T = 26;
      const leg = (f) => { const th = .52 * Math.sin(f) + .06, kn = .12 + .9 * Math.max(0, Math.cos(f)); return [[Math.sin(th) * T, Math.cos(th) * T], [Math.sin(th) * T + Math.sin(th - kn) * T, Math.cos(th) * T + Math.cos(th - kn) * T], th - kn]; };
      const L = leg(a), R = leg(a + Math.PI), hy = -Math.max(L[1][1], R[1][1]) - 4;
      const sx = 8, sy = hy - 32; // shoulders ahead of hips: leaning into the climb
      const arm = (f) => { const t = .42 * Math.sin(f) + .1, e = [sx + Math.sin(t) * 16, sy + Math.cos(t) * 16]; return [[sx, sy], e, [e[0] + Math.sin(t + 1.15) * 16, e[1] + Math.cos(t + 1.15) * 16]]; };
      const pole = (A, f) => { const [x, y] = A[2], up = Math.max(0, Math.cos(f)) * 7; k.limb([[x + 2, y - 7], [x - 9 - 8 * Math.sin(f), -up]], 2.2); k.limb([[x + 1, y - 5], [x + 2, y - 8]], 4.5); };
      const boot = (l) => {
        const x = l[1][0], y = hy + l[1][1];
        k.limb([[0, hy], [l[0][0], hy + l[0][1]], [x, y - 2]], 8.5);
        c.save(); c.translate(x, y); c.rotate(-l[2] * .7); k.fill("M-6 -11L5 -11L6 -4C11 -3 13 0 13 4L-6 4Z"); c.restore();
      };
      const far = arm(a), near = arm(a + Math.PI);
      c.globalAlpha = .55; pole(far, a); k.limb(far, 5.5); boot(R); c.globalAlpha = 1;
      boot(L);
      k.limb([[0, hy - 3], [sx - 1, sy + 2]], 15);
      c.save(); c.translate(-3, hy - 4); c.rotate(.2);
      k.rect(-27, -42, 21, 42, 7); k.rect(-25, -53, 17, 13, 5); k.rect(-32, -22, 8, 18, 3);
      k.rect(-29, 1, 24, 9, 4.5, FIRE);
      k.line("M-25 -40L-9 -40M-23 -16L-10 -16M-23 -28L-10 -28", 1.5, k.B); k.line("M-5 -36L-3 -8", 1.8, k.B);
      c.restore();
      k.limb([[sx + 1, sy - 4], [sx + 4, sy - 11]], 6); k.dot(sx + 5, sy - 18, 8.5);
      k.fill(`M${sx - 5} ${sy - 21}C${sx - 4} ${sy - 33} ${sx + 13} ${sy - 33} ${sx + 14} ${sy - 22}Z`); k.line(`M${sx - 9} ${sy - 20}L${sx + 20} ${sy - 21}`, 3.2);
      pole(near, a + Math.PI);
      c.strokeStyle = k.B; c.lineWidth = 8.5; c.beginPath(); near.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); k.limb(near, 5.5);
    } },

    scooter: { len: 150, draw(k, d) {
      k.line("M44 -58L52 -16", 5);
      k.wheel(-46, 16, d); k.wheel(53, 16, d);
      k.fill("M-76 -42C-70 -56 -40 -58 -10 -53C-8 -38 -4 -26 4 -23L22 -23L36 -68L46 -68C48 -52 54 -42 62 -35L44 -32C36 -14 28 -11 10 -11L-24 -11C-26 -30 -44 -38 -60 -34Z");
      k.fill("M33 -34C42 -44 62 -44 72 -30C62 -36 48 -36 38 -28Z");
      k.fill("M-72 -58C-50 -65 -20 -64 -6 -56L-10 -52L-68 -53Z");
      k.line("M41 -68L36 -84M30 -84L42 -86", 4); k.dot(46, -72, 6.5); k.dot(48.5, -72, 3, k.B);
      k.line("M38 -84L40 -98", 1.6); k.dot(41, -100, 4);
      k.line("M-62 -44C-46 -46 -26 -45 -14 -42", 1.5, k.B);
      k.rect(-80, -48, 6, 6, 2, FIRE);
      k.rider([-30, -66], [-20, -102], [-13, -120], [4, -82], [33, -84], [4, -62], [8, -27]);
    } },

    bike: { len: 190, draw(k, d) {
      k.line("M-6 -30L-60 -24M42 -76L64 -24", 5.5);
      k.wheel(-60, 25, d, 7); k.wheel(64, 25, d, 7);
      k.fill("M-16 -50L28 -50L32 -24L18 -16L-12 -18Z");
      k.line("M-8 -42L22 -42M-8 -36L23 -36M-8 -30L24 -30", 1.5, k.B);
      k.line("M22 -26C12 -12 0 -14 -14 -15", 5); k.line("M-14 -15L-76 -24", 8);
      k.fill("M-8 -52C-8 -68 4 -80 24 -79C36 -78 44 -72 46 -64L32 -50Z");
      k.line("M-2 -60C8 -70 24 -72 36 -66", 1.5, k.B);
      k.fill("M-82 -76C-60 -66 -34 -64 -6 -66L-8 -52L-42 -52Z");
      k.fill("M40 -46C50 -60 82 -58 92 -40C80 -50 60 -52 46 -42Z");
      k.dot(53, -74, 9); k.dot(56, -74, 4.5, k.B); k.line("M42 -78L30 -90L22 -90", 4);
      k.rect(-86, -78, 7, 5, 2, FIRE);
      k.rider([-30, -74], [-6, -110], [6, -126], [14, -92], [28, -90], [12, -66], [-2, -28]);
    } },

    car: { len: 232, draw(k, d) {
      k.fill("M-114 -20C-117 -40 -112 -50 -86 -53C-62 -70 -42 -75 -8 -75C24 -75 42 -65 60 -52C90 -50 110 -44 114 -30L115 -17C114 -13 110 -12 106 -12L-106 -12C-111 -12 -113 -14 -114 -20Z");
      k.fill("M-70 -53C-54 -64 -40 -68 -15 -68L-15 -53Z", k.B); k.fill("M-8 -68C18 -68 30 -62 45 -52L-8 -53Z", k.B);
      k.line("M-12 -50L-12 -17M48 -49C50 -40 48 -30 44 -26M-78 -48L-92 -46", 1.4, k.B);
      k.line("M-26 -44L-18 -44M34 -44L42 -44", 2, k.B);
      k.fill("M92 -44C102 -42 108 -38 111 -33L98 -35Z", k.B); k.rect(-115, -44, 11, 5, 2, FIRE);
      k.wheel(-68, 18, d, 5, 3); k.wheel(72, 18, d, 5, 3);
    } },

    suv: { len: 240, draw(k, d) {
      k.dot(-117, -58, 17); k.ring(-117, -58, 8, 1.5, k.B);
      k.fill("M-114 -26L-113 -66L-102 -99C-100 -104 -96 -106 -90 -106L16 -106C26 -106 32 -102 37 -95L56 -68L104 -62C112 -60 116 -54 116 -44L117 -26C117 -21 114 -19 110 -19L-108 -19C-112 -19 -114 -21 -114 -26Z");
      k.fill("M-101 -70L-92 -97L-66 -97L-66 -70Z", k.B); k.fill("M-59 -97L-16 -97L-16 -70L-59 -70Z", k.B); k.fill("M-9 -97L14 -97C22 -97 26 -94 30 -88L42 -70L-9 -70Z", k.B);
      k.line("M-62 -66L-62 -30M-12 -66L-12 -24M44 -64L44 -34M52 -54L104 -51", 1.4, k.B);
      k.line("M-26 -60L-18 -60M28 -60L36 -60", 2.2, k.B);
      k.rect(104, -56, 11, 8, 2, k.B); k.rect(-114, -64, 5, 12, 1, FIRE);
      k.line("M-88 -112L12 -112M-80 -112L-80 -106M4 -112L4 -106", 3);
      k.rect(-74, -127, 34, 13, 3); k.rect(-37, -124, 30, 10, 3); k.line("M-58 -127L-58 -114", 1.4, k.B);
      k.wheel(-70, 23, d, 6, 4); k.wheel(74, 23, d, 6, 4);
    } },

    bus: { len: 350, draw(k, d) {
      k.fill("M-172 -24L-172 -116C-172 -125 -167 -129 -158 -129L148 -129C162 -129 168 -122 170 -108L175 -62L175 -24C175 -18 172 -15 166 -15L-163 -15C-169 -15 -172 -18 -172 -24Z");
      for (let i = 0; i < 6; i++) k.rect(-162 + i * 43, -116, 38, 34, 4, k.B);
      k.rect(98, -116, 32, 94, 3, k.B); k.rect(101, -113, 11.5, 88, 2); k.rect(115, -113, 11.5, 88, 2);
      k.rect(103, -108, 8, 44, 1, k.B); k.rect(117, -108, 8, 44, 1, k.B);
      k.fill("M138 -116L152 -116C158 -116 160 -112 161 -106L166 -66L138 -66Z", k.B);
      k.line("M-170 -70L92 -70M-170 -64L92 -64", 1.5, k.B);
      k.rect(165, -46, 9, 10, 2, k.B); k.rect(-172, -58, 5, 14, 1, FIRE); k.rect(-120, -136, 80, 8, 3);
      k.line("M168 -112L180 -108L180 -92", 3);
      k.wheel(-108, 21, d, 8, 4); k.wheel(66, 21, d, 8, 4);
    } },

    // bullet train: long duckbill nose, small windows, twin blue bands, faired bogies
    train: { len: 960, draw(k, d) {
      const BLUE = "#1d56b0", SHADE = "#c9d2de";
      for (const x of [-420, -290, -180, -50, 70, 300]) for (const o of [-16, 16]) k.wheel(x + o, 9.5, d, 3);
      k.rect(-476, -26, 860, 15, 3, "#5d6b80");                                      // underframe skirt
      for (const x of [-235, 5]) k.rect(x - 5, -96, 10, 78, 0, "#3d4a60");           // gangways
      const car = (x, w) => {
        k.rect(x, -103, w, 84, 7);
        k.rect(x + 14, -106, w - 28, 5, 2, SHADE);                                   // roof fairing
        k.rect(x, -53, w, 9, 0, BLUE); k.rect(x, -41, w, 2.6, 0, BLUE);
        for (let i = 0; i < 10; i++) k.rect(x + 38 + i * 16.2, -80, 10, 14, 3, k.B);
        for (const a of [x + 12, x + w - 27]) { k.line(`M${a} -24L${a} -88L${a + 15} -88L${a + 15} -24`, 1.2, "#9aa7b8"); k.rect(a + 4, -80, 7, 14, 2.5, k.B); }
      };
      car(-478, 238); car(-230, 230);
      // leading car, drawn out into the nose
      k.fill("M10 -26L10 -96C10 -101 13 -103 18 -103L214 -103C262 -103 288 -90 322 -72C366 -58 430 -52 464 -36C476 -30 476 -19 460 -17L18 -17C12 -17 10 -20 10 -26Z");
      k.rect(24, -106, 170, 5, 2, SHADE);
      k.fill("M10 -53L330 -53C376 -52 424 -46 462 -37C430 -40 384 -44 330 -44L10 -44Z", BLUE);
      k.fill("M10 -41L330 -41C372 -41 410 -38 440 -34C410 -36 372 -38.400 330 -38.400L10 -38.400Z", BLUE);
      for (let i = 0; i < 9; i++) k.rect(48 + i * 16.2, -80, 10, 14, 3, k.B);
      k.line("M22 -24L22 -88L37 -88L37 -24", 1.2, "#9aa7b8"); k.rect(26, -80, 7, 14, 2.5, k.B);
      k.line("M206 -24L206 -88L221 -88L221 -24", 1.2, "#9aa7b8"); k.rect(210, -80, 7, 14, 2.5, k.B);
      k.fill("M262 -92C284 -88 304 -78 318 -70C300 -67 276 -68 262 -70C257 -76 257 -88 262 -92Z", k.B); k.line("M284 -86L280 -69", 2);
      k.fill("M392 -56C412 -53 428 -49 440 -44C424 -44 406 -47 392 -51Z", "#fff3c4"); k.line("M390 -57C412 -54 430 -50 442 -43", 1.2, k.B);
      k.line("M350 -20C400 -20 440 -22 468 -27", 1.6, "#9aa7b8");
      // low pantograph between its wind shields
      k.fill("M-176 -106L-168 -117L-72 -117L-64 -106Z", SHADE); k.line("M-120 -114L-98 -130L-116 -147M-134 -147L-98 -147", 2.4, "#5d6b80");
    } },

    boat: { len: 180, draw(k) {
      k.line("M0 -18L0 -178", 3.5); k.line("M-70 -32L0 -32", 3);
      k.fill("M-5 -170C-14 -120 -40 -72 -70 -38L-5 -38Z"); k.fill("M6 -160C26 -110 54 -62 80 -26L6 -30Z");
      k.line("M-5 -128L-27 -122M-5 -96L-43 -88M-5 -66L-61 -56M6 -120L22 -116M6 -80L46 -74", 1.3, k.B);
      k.fill("M0 -178L-20 -172L0 -166Z", FIRE);
      k.fill("M-86 -22C-40 -16 40 -16 96 -28C86 0 66 14 50 18L-60 18C-76 8 -84 -6 -86 -22Z");
      k.line("M-82 -12C-40 -6 40 -6 88 -16", 1.6, k.B);
      k.limb([[-50, -22], [-46, -42]], 11); k.dot(-44, -54, 7);
    } },

    // cruise liner
    ship: { len: 570, draw(k) {
      // funnels, mast, party lights
      k.fill("M-150 -124L-162 -172L-112 -172L-94 -124Z"); k.fill("M-159 -160L-162 -172L-112 -172L-107.500 -160Z", FIRE);
      k.fill("M-70 -124L-80 -164L-38 -164L-22 -124Z"); k.fill("M-77 -152L-80 -164L-38 -164L-33 -152Z", FIRE);
      k.line("M74 -124L70 -176M60 -160L82 -160M64 -170L78 -170", 2.4); k.dot(90, -132, 8);
      k.line("M-38 -164Q20 -140 70 -174Q170 -110 262 -66", 1);
      for (let i = 1; i < 9; i++) { const t = i / 9, u = 1 - t; k.dot(u * u * -38 + 2 * u * t * 20 + t * t * 70, u * u * -164 + 2 * u * t * -140 + t * t * -174 + 2, 1.8, FIRE); }
      for (let i = 1; i < 14; i++) { const t = i / 14, u = 1 - t; k.dot(u * u * 70 + 2 * u * t * 170 + t * t * 262, u * u * -174 + 2 * u * t * -110 + t * t * -66 + 2, 1.8, FIRE); }
      // stepped passenger decks
      k.fill("M-262 -36L-262 -58L-248 -58L-248 -80L-230 -80L-230 -102L-206 -102L-206 -124L104 -124C124 -124 136 -116 146 -102L170 -80L192 -58L216 -36Z");
      k.line("M-262 -58L192 -58M-248 -80L170 -80M-230 -102L146 -102", 1.6, k.B);
      const row = (x0, x1, y, w, h, g) => { for (let x = x0; x + w <= x1; x += w + g) k.rect(x, y, w, h, 1.2, k.B); };
      row(-198, 74, -118, 9, 10, 4); row(-222, 126, -97, 8, 11, 3.4); row(-240, 150, -75, 8, 11, 3.4);
      k.fill("M84 -118L104 -118C116 -118 124 -114 130 -107L84 -107Z", k.B);
      for (let i = 0; i < 9; i++) { const x = -236 + i * 42; k.rect(x - 2, -54, 34, 15, 2, k.B); k.fill(`M${x} -48L${x + 30} -48C${x + 28} -41 ${x + 24} -40 ${x + 20} -40L${x + 8} -40C${x + 3} -40 ${x + 1} -43 ${x} -48Z`, FIRE); }
      // raked hull
      k.fill("M-272 -38L206 -38L284 -62C268 -26 246 6 222 28L-244 28C-262 10 -270 -12 -272 -38Z");
      k.line("M-270 -26L212 -26L270 -42", 2, FIRE);
      for (let i = 0; i < 26; i++) k.dot(-246 + i * 17.4, -13, 2.6, k.B);
      k.line("M236 -30L236 -18M230 -19C232 -13 240 -13 242 -19", 1.8, k.B);
    } },

    prop: { len: 230, draw(k, d) {
      k.fill("M96 -8C94 -20 78 -27 54 -29L36 -47C14 -52 -14 -52 -30 -43L-98 -25L-114 -62L-130 -62L-124 -17L-60 -1C-20 9 54 11 88 5C94 3 96 -2 96 -8Z");
      k.fill("M47 -29L33 -43L14 -45L14 -28Z", k.B); k.fill("M8 -45L-16 -45L-16 -27L8 -28Z", k.B); k.fill("M-22 -43L-40 -35L-40 -26L-22 -27Z", k.B);
      k.line("M-110 -14L66 -12", 1.5, k.B);
      k.line("M18 2L30 -50", 3); k.fill("M-36 -53C-22 -62 54 -62 68 -53C44 -49 0 -49 -36 -53Z"); k.fill("M-138 -27C-126 -32 -100 -32 -92 -27C-104 -24 -124 -24 -138 -27Z");
      k.line("M4 4L-8 18M70 6L74 18", 3); k.dot(-9, 21, 8); k.dot(74, 21, 7); k.dot(-9, 21, 3, k.B); k.dot(74, 21, 2.6, k.B);
      k.fill("M95 -16C104 -14 108 -10 108 -7C108 -4 104 0 95 1Z");
      const h = 36 * Math.abs(Math.cos(d / 9)) + 4; k.line(`M103 ${-7 - h}L103 ${-7 + h}`, 3.5);
      k.dot(-122, -64, 3, FIRE);
    } },

    airliner: { len: 450, draw(k) {
      k.c.globalAlpha = .6; k.fill("M20 -18L-24 -56L-40 -56L-20 -18Z"); k.c.globalAlpha = 1;
      k.fill("M-126 -34L-178 -112L-208 -112L-192 -26Z");
      k.fill("M222 -4C214 -24 190 -38 156 -39L-126 -39C-162 -37 -196 -30 -226 -20C-200 -2 -160 13 -112 15L150 15C192 15 218 8 222 -4Z");
      k.line("M-176 -88L-196 -88", 5, k.B);
      for (let i = 0; i < 25; i++) if (i !== 8 && i !== 17) k.rect(-112 + i * 10.4, -23, 5, 7.5, 2, k.B);
      k.line("M-29 -28L-29 -4M65 -28L65 -4M168 -28L168 -4", 1.2, k.B);
      k.fill("M180 -29L196 -25C202 -21 206 -18 208 -15L186 -17Z", k.B); k.line("M-204 -12C-120 0 100 2 218 0", 1.4, k.B);
      k.rect(4, 18, 50, 21, 9); k.line("M44 19L44 38", 1.5, k.B);
      k.fill("M58 3L-62 52L-92 54L-34 3Z"); k.line("M58 3L-62 52L-92 54L-34 3", 1.6, k.B);
      k.fill("M-150 -18L-212 4L-228 4L-196 -20Z"); k.line("M-150 -18L-212 4L-228 4L-196 -20", 1.4, k.B);
      k.dot(-92, 53, 3, FIRE);
    } },

    jet: { len: 300, draw(k, d) {
      const f = 34 + 12 * Math.sin(d / 5);
      k.fill(`M-128 -14L${(-128 - f * 1.6).toFixed(0)} -6L-128 2Z`, FIRE); k.fill(`M-128 -10L${(-128 - f * .8).toFixed(0)} -6L-128 -2Z`, k.B);
      k.fill("M156 -4C120 -13 92 -18 66 -20C50 -37 18 -39 -4 -26L-56 -24L-92 -72L-116 -72L-104 -22L-128 -18L-128 4L-60 10L40 10C92 9 126 3 156 -4Z");
      k.fill("M58 -21C46 -32 26 -34 10 -27L10 -22Z", k.B); k.line("M34 -31L34 -21", 2);
      k.line("M156 -4L176 -4", 1.8); k.line("M-116 -8L66 -10L130 -6", 1.3, k.B); k.fill("M44 -6L20 6L6 6L20 -6Z", k.B);
      k.fill("M34 0L-84 26L-112 27L-78 0Z"); k.line("M34 0L-84 26L-112 27L-78 0", 1.6, k.B);
      k.fill("M-86 -4L-132 12L-148 12L-122 -6Z"); k.line("M-86 -4L-132 12L-148 12L-122 -6", 1.3, k.B);
      k.line("M-104 27L-60 27M-34 20L6 20", 3.4);
    } },

    // nose up; throttle 0..1
    rocket: { len: 90, draw(k, d, throttle = 1) {
      if (throttle > 0) {
        const L = (70 + 14 * Math.sin(d / 6)) * throttle;
        k.fill(`M-15 -14C-20 ${(L * .4).toFixed(0)} -6 ${(L * .8).toFixed(0)} 0 ${L.toFixed(0)}C6 ${(L * .8).toFixed(0)} 20 ${(L * .4).toFixed(0)} 15 -14Z`, FIRE);
        k.fill(`M-8 -14C-9 ${(L * .2).toFixed(0)} -3 ${(L * .4).toFixed(0)} 0 ${(L * .55).toFixed(0)}C3 ${(L * .4).toFixed(0)} 9 ${(L * .2).toFixed(0)} 8 -14Z`, "#ffe3b0");
      }
      k.fill("M-12 -34L12 -34L17 -12L-17 -12Z");
      k.fill("M-24 -92L-46 -52L-46 -20L-22 -36Z"); k.fill("M24 -92L46 -52L46 -20L22 -36Z");
      k.fill("M0 -252C18 -228 25 -200 25 -168L25 -40C25 -34 22 -32 18 -32L-18 -32C-22 -32 -25 -34 -25 -40L-25 -168C-25 -200 -18 -228 0 -252Z");
      k.line("M-23 -190L23 -190M-25 -112L25 -112M-25 -106L25 -106M0 -100L0 -40", 1.5, k.B);
      k.dot(0, -156, 11, k.B); k.dot(0, -156, 7); k.dot(0, -156, 5, k.B);
      k.line("M0 -252L0 -268", 2);
    } },
    kit
  };
})();
